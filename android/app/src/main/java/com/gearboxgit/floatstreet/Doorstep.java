package com.gearboxgit.floatstreet;

import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import javax.net.SocketFactory;

/**
 * Where a visitor hands over one code and is handed one back. Each is a single line of plain text, and
 * then the line closes: everything after that goes through the game's own encrypted connection.
 * Nothing here is Android's, so it can be tested anywhere.
 */
final class Doorstep implements Closeable {

    interface Visitor {
        /** Somebody handed us a code. Give the reply to {@link #answer}. */
        void called(String call, String code, String from);
    }

    /** Longest code worth reading. Real ones are under 400 letters. */
    static final int LONGEST = 2000;
    /** Time for one whole visit. Making a code takes a device up to two seconds. */
    static final int PATIENCE_MS = 20_000;
    /** Visitors at once. More than this is not a queue of friends. */
    static final int AT_ONCE = 6;

    private final ServerSocket door;
    private final Visitor visitor;
    /** Those who have handed over a code, by the number of their call. */
    private final Map<String, Socket> waiting = new ConcurrentHashMap<>();
    /** Everybody inside, oldest first, by address. One device cannot take up more than one place. */
    private final Map<String, Socket> inside = new LinkedHashMap<>();
    /** Shared by every doorstep, so a late reply never goes to a visitor at the next one. */
    private static final AtomicInteger COUNT = new AtomicInteger();
    private final int patience;

    Doorstep(Visitor visitor) throws IOException {
        this(visitor, PATIENCE_MS);
    }

    Doorstep(Visitor visitor, int patience) throws IOException {
        this.visitor = visitor;
        this.patience = patience;
        door = new ServerSocket(0);
        start("doorstep", this::welcome);
    }

    int port() {
        return door.getLocalPort();
    }

    private void welcome() {
        while (!door.isClosed()) {
            Socket guest;
            try {
                guest = door.accept();
            } catch (IOException e) {
                if (door.isClosed()) return;
                // Out of sockets for a moment. Do not spin.
                try {
                    Thread.sleep(200);
                } catch (InterruptedException stop) {
                    return;
                }
                continue;
            }
            letIn(guest);
            start("visitor", () -> visit(guest));
        }
    }

    /** With no room left, whoever has stood there longest without a word makes way. */
    private void letIn(Socket guest) {
        String from = address(guest.getInetAddress());
        synchronized (inside) {
            Socket before = inside.remove(from);
            if (before != null) shut(before);
            if (inside.size() >= AT_ONCE) {
                String longest = null;
                for (Map.Entry<String, Socket> e : inside.entrySet()) {
                    if (waiting.containsValue(e.getValue())) continue;
                    longest = e.getKey();
                    break;
                }
                if (longest == null) shut(guest);
                else shut(inside.remove(longest));
            }
            if (!guest.isClosed()) inside.put(from, guest);
        }
    }

    private void visit(Socket guest) {
        String call = "c" + COUNT.incrementAndGet();
        try {
            long until = System.nanoTime() + patience * 1_000_000L;
            String code = readLine(guest, until);
            if (code.isEmpty()) return;
            waiting.put(call, guest);
            visitor.called(call, code, address(guest.getInetAddress()));
            // Wait for the reply to go, or for time to run out. The guest says nothing more, so this read only ends then.
            guest.setSoTimeout(left(until));
            while (guest.getInputStream().read() >= 0) if (System.nanoTime() > until) break;
        } catch (IOException | RuntimeException e) {
            // They left, dawdled or talked nonsense. Nobody here needs to know.
        } finally {
            waiting.remove(call);
            shut(guest);
            synchronized (inside) {
                inside.values().remove(guest);
            }
        }
    }

    /** An empty reply is a polite no. Does nothing if the visitor has gone. */
    void answer(String call, String reply) {
        Socket guest = waiting.remove(call);
        if (guest == null) return;
        try {
            write(guest, reply);
            guest.shutdownOutput();
        } catch (IOException e) {
            shut(guest);
        }
    }

    @Override
    public void close() {
        shut(door);
        synchronized (inside) {
            for (Socket s : inside.values()) shut(s);
            inside.clear();
        }
        waiting.clear();
    }

    /** Hand a code to somebody else's doorstep, and wait for theirs. */
    static String ask(InetAddress host, int port, String code) throws IOException {
        return ask(SocketFactory.getDefault(), host, port, code, PATIENCE_MS);
    }

    /** `network` makes sure the call goes out over the Wi-Fi they were found on. */
    static String ask(SocketFactory network, InetAddress host, int port, String code, int patience) throws IOException {
        long until = System.nanoTime() + patience * 1_000_000L;
        try (Socket s = network.createSocket()) {
            s.connect(new InetSocketAddress(host, port), Math.min(patience, 6_000));
            write(s, code);
            return readLine(s, until);
        }
    }

    private static void write(Socket s, String line) throws IOException {
        s.getOutputStream().write((line + "\n").getBytes(StandardCharsets.US_ASCII));
        s.getOutputStream().flush();
    }

    private static String readLine(Socket s, long until) throws IOException {
        InputStream in = s.getInputStream();
        StringBuilder line = new StringBuilder();
        while (line.length() <= LONGEST) {
            // The clock is for the whole line, so sending a letter now and then does not buy more time.
            s.setSoTimeout(left(until));
            int c = in.read();
            if (c < 0) throw new IOException("They left.");
            if (c == '\n') return line.toString();
            if (c < ' ' || c > '~') throw new IOException("Not a code.");
            line.append((char) c);
        }
        throw new IOException("Too long.");
    }

    private static int left(long until) throws SocketTimeoutException {
        long ms = (until - System.nanoTime()) / 1_000_000L;
        if (ms <= 0) throw new SocketTimeoutException("Took too long.");
        return (int) ms;
    }

    /** Without the network interface Android adds to some addresses, which means nothing to another device. */
    static String address(InetAddress a) {
        String text = a.getHostAddress();
        int extra = text.indexOf('%');
        return extra < 0 ? text : text.substring(0, extra);
    }

    static void start(String name, Runnable work) {
        Thread t = new Thread(work, name);
        t.setDaemon(true);
        t.start();
    }

    private static void shut(Closeable c) {
        try {
            c.close();
        } catch (IOException e) {
            // Already gone.
        }
    }
}
