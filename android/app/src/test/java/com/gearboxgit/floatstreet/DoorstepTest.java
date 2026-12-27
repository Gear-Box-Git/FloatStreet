package com.gearboxgit.floatstreet;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.net.InetAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.Test;

public class DoorstepTest {

    private final InetAddress here = InetAddress.getLoopbackAddress();
    private Doorstep door;

    private String ask(String code, int patience) throws IOException {
        return Doorstep.ask(javax.net.SocketFactory.getDefault(), here, door.port(), code, patience);
    }

    @Test
    public void passesOneCodeEachWay() throws Exception {
        door = new Doorstep((call, code, from) -> new Thread(() -> door.answer(call, "reply to " + code + " from " + from)).start());
        assertEquals("reply to FS-abc from 127.0.0.1", Doorstep.ask(here, door.port(), "FS-abc"));
        assertEquals("reply to FS-def from 127.0.0.1", Doorstep.ask(here, door.port(), "FS-def"));
        door.close();
        assertThrows(IOException.class, () -> Doorstep.ask(here, door.port(), "FS-abc"));
    }

    @Test
    public void anEmptyReplyIsANo() throws Exception {
        door = new Doorstep((call, code, from) -> door.answer(call, ""));
        assertEquals("", Doorstep.ask(here, door.port(), "FS-abc"));
        door.close();
    }

    @Test
    public void sendsNonsenseAwayWithoutBotheringTheGame() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        door = new Doorstep((call, code, from) -> calls.incrementAndGet(), 1500);
        assertThrows(IOException.class, () -> ask("x".repeat(Doorstep.LONGEST + 50), 1500));
        assertThrows(IOException.class, () -> ask("\u0001\u0002", 1500));
        assertEquals(0, calls.get());
        door.close();
    }

    @Test
    public void dawdlersAndCrowdsDoNotKeepFriendsOut() throws Exception {
        door = new Doorstep((call, code, from) -> door.answer(call, "ok"), 600);
        List<Socket> crowd = new ArrayList<>();
        for (int i = 0; i < Doorstep.AT_ONCE + 10; i++) crowd.add(new Socket(here, door.port()));
        // One letter at a time does not buy more time.
        long end = System.nanoTime() + 1_500_000_000L;
        while (System.nanoTime() < end) {
            for (Socket s : crowd) try { s.getOutputStream().write('F'); } catch (IOException gone) { /* shown out */ }
            Thread.sleep(50);
        }
        assertEquals("ok", Doorstep.ask(here, door.port(), "FS-abc"));
        for (Socket s : crowd) s.close();
        door.close();
    }

    @Test
    public void aCrowdFromManyAddressesMakesWayForAFriend() throws Exception {
        door = new Doorstep((call, code, from) -> door.answer(call, "ok"), 10_000);
        List<Socket> crowd = new ArrayList<>();
        for (int i = 0; i < Doorstep.AT_ONCE * 3; i++) crowd.add(new Socket(here, door.port(), InetAddress.getByName("127.0.1." + (i + 1)), 0));
        assertEquals("ok", ask("FS-abc", 2000));
        for (Socket s : crowd) s.close();
        door.close();
    }

    @Test
    public void aLateReplyNeverReachesSomebodyAtTheNextDoor() throws Exception {
        List<String> calls = java.util.Collections.synchronizedList(new ArrayList<>());
        for (int i = 0; i < 2; i++) {
            door = new Doorstep((call, code, from) -> { calls.add(call); door.answer(call, "ok"); });
            assertEquals("ok", ask("FS-abc", 2000));
            door.close();
        }
        assertTrue(!calls.get(0).equals(calls.get(1)));
    }

    @Test
    public void givesUpOnASilentHost() throws Exception {
        door = new Doorstep((call, code, from) -> {});
        long from = System.nanoTime();
        assertThrows(IOException.class, () -> ask("FS-abc", 500));
        assertTrue(System.nanoTime() - from < 3_000_000_000L);
        door.close();
    }

    @Test
    public void namesAreCutWithoutSplittingALetter() {
        assertEquals("Mara", NearbyPlugin.fit("Mara"));
        assertEquals("A friend", NearbyPlugin.fit(""));
        String boats = NearbyPlugin.fit("⛵🏠".repeat(20));
        assertTrue(boats.endsWith("⛵") || boats.endsWith("🏠"));
    }
}
