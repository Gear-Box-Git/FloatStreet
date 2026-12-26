package com.gearboxgit.floatstreet;

import android.content.Context;
import android.net.Network;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.net.SocketFactory;

/**
 * Finds other people playing on the same Wi-Fi, and passes one code each way. The web side is src/net/radio.ts.
 * All that is ever announced is the name the player goes by in the harbour.
 */
@CapacitorPlugin(name = "Nearby", permissions = { @Permission(alias = "local", strings = { NearbyPlugin.LOCAL_NETWORK }) })
public class NearbyPlugin extends Plugin {

    static final String LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK";
    private static final String TYPE = "_floatstreet._tcp";
    /** Service names may be 63 bytes. Leave room for the number Android adds when two are the same. */
    private static final int NAME_BYTES = 56;

    private static final int LOOKUP_MS = 8_000;

    /** As `found`, but kept when the search stops: the player may close the card while their knock is on its way. */
    private final Map<String, NsdServiceInfo> known = new ConcurrentHashMap<>();
    private final Map<String, NsdServiceInfo> found = new ConcurrentHashMap<>();
    private Doorstep door;
    private volatile NsdManager.RegistrationListener sign;
    private volatile NsdManager.DiscoveryListener search;
    /** The name others see, once Android has settled it. */
    private volatile String ours;
    /** What to bring back when the app returns from the background. */
    private String wantedName;
    private boolean wantedSearch;

    private NsdManager nsd() {
        return (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
    }

    // ---------- Permission. Before Android 17 there is nothing to ask. ----------

    /** With `ask` false this only looks at how things stand, and puts no question to the player. */
    @PluginMethod
    public void allow(PluginCall call) {
        boolean yes = Build.VERSION.SDK_INT < 37 || getPermissionState("local") == PermissionState.GRANTED;
        if (yes || !Boolean.TRUE.equals(call.getBoolean("ask", false))) allowed(call, yes);
        else requestPermissionForAlias("local", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        allowed(call, getPermissionState("local") == PermissionState.GRANTED);
    }

    private static void allowed(PluginCall call, boolean yes) {
        JSObject out = new JSObject();
        out.put("allowed", yes);
        call.resolve(out);
    }

    // ---------- Being found ----------

    @PluginMethod
    public synchronized void open(PluginCall call) {
        wantedName = call.getString("name", "A friend");
        try {
            hang(call);
        } catch (IOException | RuntimeException e) {
            wantedName = null;
            takeDown();
            call.reject("Could not open the door.", e);
        }
    }

    @PluginMethod
    public synchronized void close(PluginCall call) {
        wantedName = null;
        takeDown();
        call.resolve();
    }

    /** `call` hears how it went. Without one, a failure is told to the game as news. */
    private synchronized void hang(PluginCall call) throws IOException {
        takeDown();
        door = new Doorstep((id, code, from) -> {
            JSObject o = new JSObject();
            o.put("call", id);
            o.put("code", code);
            o.put("from", from);
            notifyListeners("call", o);
        });
        NsdServiceInfo info = new NsdServiceInfo();
        info.setServiceName(fit(wantedName));
        info.setServiceType(TYPE);
        info.setPort(door.port());
        sign = new NsdManager.RegistrationListener() {
            @Override
            public void onServiceRegistered(NsdServiceInfo i) {
                if (sign == this) {
                    ours = i.getServiceName();
                    lose(ours);
                }
                // Closed again in the meantime is no failure.
                if (call != null) call.resolve();
            }

            @Override
            public void onRegistrationFailed(NsdServiceInfo i, int error) {
                if (sign == this) failed(call, "open");
                else if (call != null) call.resolve();
            }

            @Override
            public void onServiceUnregistered(NsdServiceInfo i) {}

            @Override
            public void onUnregistrationFailed(NsdServiceInfo i, int error) {}
        };
        nsd().registerService(info, NsdManager.PROTOCOL_DNS_SD, sign);
    }

    private synchronized void takeDown() {
        if (sign != null) {
            try {
                nsd().unregisterService(sign);
            } catch (RuntimeException e) {
                // It never went up.
            }
        }
        sign = null;
        ours = null;
        if (door != null) door.close();
        door = null;
    }

    @PluginMethod
    public void answer(PluginCall call) {
        String id = call.getString("call", ""), reply = call.getString("reply", "");
        Doorstep at;
        synchronized (this) {
            at = door;
        }
        // Capacitor has one thread for every call the game makes, saves included. Never keep it waiting on a network.
        Doorstep.start("answer", () -> {
            if (at != null) at.answer(id, reply);
            call.resolve();
        });
    }

    // ---------- Finding others ----------

    @PluginMethod
    public synchronized void look(PluginCall call) {
        wantedSearch = true;
        try {
            startSearch(call);
        } catch (RuntimeException e) {
            wantedSearch = false;
            search = null;
            call.reject("Could not look around.", e);
        }
    }

    @PluginMethod
    public synchronized void stopLooking(PluginCall call) {
        wantedSearch = false;
        stopSearch();
        call.resolve();
    }

    private synchronized void startSearch(PluginCall call) {
        stopSearch();
        search = new NsdManager.DiscoveryListener() {
            @Override
            public void onServiceFound(NsdServiceInfo i) {
                String name = i.getServiceName();
                if (search != this || name == null || name.equals(ours)) return;
                known.put(name, i);
                found.put(name, i);
                tell("found", name);
            }

            @Override
            public void onServiceLost(NsdServiceInfo i) {
                if (search == this && i.getServiceName() != null) lose(i.getServiceName());
            }

            @Override
            public void onDiscoveryStarted(String type) {
                if (call != null) call.resolve();
            }

            @Override
            public void onDiscoveryStopped(String type) {}

            @Override
            public void onStartDiscoveryFailed(String type, int error) {
                if (search == this) failed(call, "look");
                else if (call != null) call.resolve();
            }

            @Override
            public void onStopDiscoveryFailed(String type, int error) {}
        };
        nsd().discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, search);
    }

    private synchronized void stopSearch() {
        NsdManager.DiscoveryListener was = search;
        search = null;
        if (was != null) {
            try {
                nsd().stopServiceDiscovery(was);
            } catch (RuntimeException e) {
                // It never started.
            }
        }
        for (String name : found.keySet()) {
            found.remove(name);
            tell("gone", name);
        }
    }

    private void failed(PluginCall call, String what) {
        synchronized (this) {
            // Only the game may ask for it again, or it could come back without the game knowing.
            if (what.equals("open")) {
                wantedName = null;
                takeDown();
            } else {
                wantedSearch = false;
                search = null;
                for (String name : found.keySet()) lose(name);
            }
        }
        if (call != null) {
            call.reject("Android could not do that just now.");
            return;
        }
        JSObject o = new JSObject();
        o.put("what", what);
        notifyListeners("failed", o);
    }

    private void lose(String name) {
        known.remove(name);
        if (found.remove(name) != null) tell("gone", name);
    }

    private void tell(String event, String name) {
        JSObject o = new JSObject();
        o.put("id", name);
        o.put("name", name);
        notifyListeners(event, o);
    }

    @PluginMethod
    @SuppressWarnings("deprecation") // The newer way to look up an address needs Android 14.
    public void call(PluginCall call) {
        NsdServiceInfo them = known.get(call.getString("id", ""));
        String code = call.getString("code", "");
        if (them == null) {
            call.reject("That jetty has gone.");
            return;
        }
        AtomicBoolean settled = new AtomicBoolean();
        NsdManager.ResolveListener lookup = new NsdManager.ResolveListener() {
            @Override
            public void onResolveFailed(NsdServiceInfo i, int error) {
                if (settled.compareAndSet(false, true)) call.reject("That jetty could not be reached. Try again.");
            }

            @Override
            public void onServiceResolved(NsdServiceInfo i) {
                if (!settled.compareAndSet(false, true)) return;
                InetAddress host = best(i);
                if (host == null) {
                    call.reject("That jetty could not be reached. Try again.");
                    return;
                }
                Doorstep.start("call", () -> {
                    try {
                        JSObject out = new JSObject();
                        out.put("reply", ask(i, host, code));
                        out.put("from", Doorstep.address(host));
                        call.resolve(out);
                    } catch (IOException | RuntimeException e) {
                        call.reject("That jetty did not answer. Try again.");
                    }
                });
            }
        };
        nsd().resolveService(them, lookup);
        // Android may never answer about a device that has just gone.
        Doorstep.start("lookup", () -> {
            try {
                Thread.sleep(LOOKUP_MS);
            } catch (InterruptedException e) {
                return;
            }
            if (!settled.compareAndSet(false, true)) return;
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    nsd().stopServiceResolution(lookup);
                } catch (RuntimeException e) {
                    // It ended by itself in the meantime.
                }
            }
            call.reject("That jetty did not answer. Try again.");
        });
    }

    private static String ask(NsdServiceInfo i, InetAddress host, String code) throws IOException {
        long began = System.nanoTime();
        try {
            return Doorstep.ask(wayTo(i), host, i.getPort(), code, Doorstep.PATIENCE_MS);
        } catch (IOException e) {
            // A VPN may forbid choosing the network, and says so at once. Then go whichever way Android sends us.
            if (System.nanoTime() - began > 1_000_000_000L) throw e;
            return Doorstep.ask(SocketFactory.getDefault(), host, i.getPort(), code, Doorstep.PATIENCE_MS);
        }
    }

    /** Wi-Fi without internet is not Android's first choice for new connections, so say which network we mean. */
    private static SocketFactory wayTo(NsdServiceInfo i) {
        Network n = Build.VERSION.SDK_INT >= 33 ? i.getNetwork() : null;
        return n == null ? SocketFactory.getDefault() : n.getSocketFactory();
    }

    /** The older kind of address if there is one, since the other kind may only work with a name attached. */
    @SuppressWarnings("deprecation")
    private static InetAddress best(NsdServiceInfo i) {
        if (Build.VERSION.SDK_INT >= 34) {
            List<InetAddress> all = i.getHostAddresses();
            for (InetAddress a : all) if (a instanceof Inet4Address) return a;
            return all.isEmpty() ? null : all.get(0);
        }
        return i.getHost();
    }

    // ---------- Our own address ----------

    @PluginMethod
    public void here(PluginCall call) {
        JSObject out = new JSObject();
        String at = wifiAddress();
        if (at != null) out.put("address", at);
        call.resolve(out);
    }

    /** Wi-Fi if there is one, else whatever local network there is. Never the phone network's. */
    private static String wifiAddress() {
        String other = null;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                String name = n.getName();
                if (!n.isUp() || n.isLoopback() || n.isPointToPoint() || name.startsWith("rmnet") || name.startsWith("ccmni") || name.startsWith("dummy")) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                    if (name.startsWith("wlan") || name.startsWith("swlan") || name.startsWith("ap")) return a.getHostAddress();
                    if (other == null) other = a.getHostAddress();
                }
            }
        } catch (SocketException | NullPointerException e) {
            return null;
        }
        return other;
    }

    /** Cut a name to what fits, without splitting a letter. */
    static String fit(String name) {
        String out = name;
        while (out.getBytes(StandardCharsets.UTF_8).length > NAME_BYTES) out = out.substring(0, out.offsetByCodePoints(out.length(), -1));
        return out.isEmpty() ? "A friend" : out;
    }

    // ---------- In the background the game sleeps, so nobody could be answered ----------

    @Override
    protected synchronized void handleOnStop() {
        takeDown();
        stopSearch();
    }

    @Override
    protected synchronized void handleOnStart() {
        try {
            if (wantedName != null && door == null) hang(null);
        } catch (IOException | RuntimeException e) {
            failed(null, "open");
        }
        try {
            if (wantedSearch && search == null) startSearch(null);
        } catch (RuntimeException e) {
            failed(null, "look");
        }
    }

    @Override
    protected synchronized void handleOnDestroy() {
        wantedName = null;
        wantedSearch = false;
        takeDown();
        stopSearch();
    }
}
