import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  try {
    const { token, exercise, weight, reps, sets } = await req.json();

    if (!token || !exercise || weight == null) {
      return new Response(JSON.stringify({ error: "Missing token, exercise, or weight" }), { status: 400 });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // 1. Look up which user this token belongs to
    const { data: tokenRow, error: tokenErr } = await admin
      .from("shortcut_tokens")
      .select("user_id")
      .eq("token", token)
      .maybeSingle();

    if (tokenErr || !tokenRow) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401 });
    }
    const userId = tokenRow.user_id;

    // 2. Fetch the user's data blob
    const { data: row, error: fetchErr } = await admin
      .from("gym_data")
      .select("data")
      .eq("user_id", userId)
      .single();

    if (fetchErr || !row) {
      return new Response(JSON.stringify({ error: "No data found for this user" }), { status: 404 });
    }

    const appData = row.data;

    // 3. Find the exercise by name (case-insensitive)
    const ex = appData.exercises.find(
      (e: any) => e.name.toLowerCase() === String(exercise).toLowerCase()
    );
    if (!ex) {
      return new Response(JSON.stringify({ error: `No exercise named "${exercise}" found` }), { status: 404 });
    }

    // 4. Append to today's session, or create one
    const today = new Date().toISOString().slice(0, 10);

    const newEntry = {
      exerciseId: ex.id,
      weight: Number(weight),
      reps: reps != null ? Number(reps) : null,
      sets: sets != null ? Number(sets) : null,
      completed: true,
    };

    const existingTodaySession = appData.sessions.find((s: any) => s.date === today);

    if (existingTodaySession) {
      existingTodaySession.entries = existingTodaySession.entries.filter((en: any) => en.exerciseId !== ex.id);
      existingTodaySession.entries.push(newEntry);
    } else {
      const dayType = appData.dayTypes.find((dt: any) => dt.exerciseIds.includes(ex.id)) || appData.dayTypes[0];
      appData.sessions.push({
        id: "shortcut_" + Date.now(),
        date: today,
        dayTypeId: dayType ? dayType.id : "unknown",
        entries: [newEntry],
      });
    }

    // 5. Save it back
    const { error: saveErr } = await admin
      .from("gym_data")
      .update({ data: appData, updated_at: new Date().toISOString() })
      .eq("user_id", userId);

    if (saveErr) {
      return new Response(JSON.stringify({ error: "Failed to save" }), { status: 500 });
    }

    return new Response(JSON.stringify({ success: true, exercise: ex.name, weight }), { status: 200 });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
