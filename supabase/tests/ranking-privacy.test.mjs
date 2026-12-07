import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const alpha = "10000000-0000-4000-8000-000000000001";
const beta = "10000000-0000-4000-8000-000000000002";
const privateMember = "10000000-0000-4000-8000-000000000003";
const moderator = "10000000-0000-4000-8000-000000000004";
const migrationDirectory = new URL("../migrations/", import.meta.url);
const query = async (sql, params) => (await db.query(sql, params)).rows;

// Supabase Auth owns these relations in the real local stack. This test only
// bootstraps the Auth objects referenced by the actual application migrations.
before(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    grant usage on schema auth to anon, authenticated;
  `);
  for (const file of (await readdir(migrationDirectory)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.exec(await readFile(new URL(file, migrationDirectory), "utf8"));
  }
  await db.exec(await readFile(new URL("../seed.sql", import.meta.url), "utf8"));
});

after(() => db.close());

async function as(role, user, run) {
  await db.exec(`set role ${role}`);
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  try {
    await run();
  } finally {
    await db.exec("reset role");
  }
}

test("anonymous access is limited to the catalogue and consented ranking output", async () => {
  await as("anon", null, async () => {
    for (const table of ["profiles", "lift_attempts", "user_roles", "moderation_events", "benchmark_datasets", "benchmark_thresholds", "benchmark_results"]) {
      await assert.rejects(query(`select * from public.${table}`), { code: "42501" });
    }
    await assert.rejects(query("select public.get_my_stats()"), { code: "42501" });
    const catalogue = await query("select slug from public.exercises");
    assert.equal(catalogue.length, 6);
    const rows = await query("select * from public.get_leaderboard()");
    assert.deepEqual(rows.map((row) => [row.alias, Number(row.score)]), [["Sample Alpha", 590], ["Sample Beta", 460]]);
    assert.deepEqual(Object.keys(rows[0]).sort(), ["age_category","alias","bodyweight_kg","completion","lifts","public_id","rank","score","sex_category","verified"]);
    assert.ok(![alpha, beta, privateMember].includes(rows[0].public_id));
    const relative = await query("select * from public.get_leaderboard(mode => 'relative')");
    assert.equal(relative[0].alias, "Sample Beta");
    assert.ok(Math.abs(Number(relative[0].score) - 766.6666667) < 0.000001);
    assert.equal(Number(relative[1].score), 737.5);
    const filtered = await query("select * from public.get_leaderboard(sex_filter => 'female', age_filter => '18-29', verified_only => true)");
    assert.deepEqual(filtered.map((row) => [row.alias, Number(row.rank), row.verified]), [["Sample Beta", 1, true]]);
    await assert.rejects(query("select * from public.get_leaderboard(page_size => 101)"), { code: "22023" });
  });
});

test("profiles and attempts are isolated, and write RPCs validate and retain snapshots", async () => {
  const [{ id: otherAttempt }] = await query("select id from public.lift_attempts where user_id = $1 limit 1", [beta]);
  await as("authenticated", alpha, async () => {
    assert.deepEqual(await query("select id from public.profiles"), [{ id: alpha }]);
    assert.ok((await query("select user_id from public.lift_attempts")).every((row) => row.user_id === alpha));
    await assert.rejects(query("update public.lift_attempts set status = 'verified'"), { code: "42501" });
    await assert.rejects(query("insert into public.user_roles values ($1,'admin')", [alpha]), { code: "42501" });
    await assert.rejects(query("select public.withdraw_attempt($1)", [otherAttempt]), { code: "42501" });
    await assert.rejects(query("select public.moderate_attempt($1,'verified','test')", [otherAttempt]), { code: "42501" });
    await query("select public.update_profile('Sample Alpha','male','30-39',33,90,true)");
    const submit = "select public.submit_attempt($1,$2,$3,$4) as id";
    const token = "20000000-0000-4000-8000-000000000001";
    const params = ["flat-bench", 105, "2025-02-01", token];
    const [attempt] = await query(submit, params);
    assert.deepEqual(await query(submit, params), [attempt]);
    for (const invalid of [0, -1, 100.001, "NaN", 501]) {
      await assert.rejects(query(submit, ["flat-bench", invalid, "2025-02-01", "20000000-0000-4000-8000-000000000002"]), { code: "22023" });
    }
    await assert.rejects(query(submit, ["flat-bench", 100, "2999-01-01", "20000000-0000-4000-8000-000000000002"]), { code: "23514" });
    const [{ get_my_stats: stats }] = await query("select public.get_my_stats()");
    const bench = stats.bests.filter((entry) => entry.slug === "flat-bench");
    assert.deepEqual(bench.map((entry) => entry.score), [105, 125]);
    assert.equal(stats.ranks.length, 14);
    const [poundForPound] = await query("select lifts from public.get_leaderboard('flat-bench','relative') where alias = 'Sample Alpha'");
    const [absolute] = await query("select lifts from public.get_leaderboard('flat-bench','absolute') where alias = 'Sample Alpha'");
    assert.deepEqual(poundForPound.lifts["flat-bench"], { score: 125, load_kg: 100, verified: false });
    assert.deepEqual(absolute.lifts["flat-bench"], { score: 105, verified: false });
    await query("select public.withdraw_attempt($1)", [attempt.id]);
    const [restored] = await query("select score from public.get_leaderboard() where alias = 'Sample Alpha'");
    assert.equal(Number(restored.score), 590);
  });
});

test("admin decisions are audited and immediately refresh eligible PBs", async () => {
  const [{ id }] = await query(`
    select a.id from public.lift_attempts a join public.exercises e on a.exercise_id = e.id
    where a.user_id = $1 and e.slug = 'flat-bench'`, [alpha]);
  await as("authenticated", moderator, async () => {
    await query("select public.moderate_attempt($1,'rejected','Synthetic review')", [id]);
    assert.deepEqual(await query("select action,actor_id,reason from public.moderation_events"),
      [{ action: "rejected", actor_id: moderator, reason: "Synthetic review" }]);
    await assert.rejects(query("delete from public.moderation_events"), { code: "42501" });
    const rows = await query("select alias from public.get_leaderboard()");
    assert.deepEqual(rows, [{ alias: "Sample Beta" }]);
  });
});

test("opt-out hides public ranks while retaining private stats and zero pull-up completion", async () => {
  await as("authenticated", beta, async () => {
    await query("select public.update_profile('Sample Beta','female','18-29',26,60,false)");
    await query(`select public.submit_attempt('weighted-pull-up',0,date '2025-02-02',
      '20000000-0000-4000-8000-000000000003',60,null,
      (select a.id from public.lift_attempts a join public.exercises e on e.id = a.exercise_id
       where e.slug = 'weighted-pull-up'))`);
    const [{ get_my_stats: stats }] = await query("select public.get_my_stats()");
    assert.equal(stats.completion, 6);
    assert.deepEqual(stats.ranks, []);
    assert.equal(stats.bests.find((entry) => entry.slug === "weighted-pull-up").score, 0);
    assert.ok(stats.history.some((entry) => entry.status === "superseded"));
  });
  await as("anon", null, async () => {
    assert.deepEqual(await query("select alias from public.get_leaderboard('weighted-pull-up')"), [{ alias: "Sample Alpha" }]);
  });
});

test("different snapshot fractions with equal overall scores share rank before paging", async () => {
  const members = [
    { id: alpha, loads: [1, 2, 15, 15, 15, 0], weights: [30, 30, 30, 30, 30, 30] },
    { id: beta, loads: [1, 1, 15, 15, 15, 0], weights: [20, 20, 30, 30, 30, 30] },
    { id: privateMember, loads: [1, 1, 10, 15, 15, 0], weights: [20, 20, 30, 30, 30, 30] },
  ];
  await db.exec("begin");
  try {
    await db.exec("delete from public.lift_attempts");
    await db.exec("update public.profiles set public_opt_in = true, consent_at = now(), consent_version = 'draft-v1'");
    for (const member of members) {
      await query(`
        insert into public.lift_attempts
          (user_id,exercise_id,load_kg,bodyweight_kg,age_category_snapshot,sex_snapshot,performed_on,request_id)
        select p.id,e.id,($2::numeric[])[e.sort_order],($3::numeric[])[e.sort_order],
          p.age_category,p.sex_category,date '2025-01-01',gen_random_uuid()
        from public.profiles p cross join public.exercises e where p.id = $1`,
        [member.id, member.loads, member.weights]);
    }
    await as("anon", null, async () => {
      const rows = await query('select alias,rank,score from public.get_leaderboard(mode => \'relative\', "offset" => 1)');
      assert.deepEqual(rows.map((row) => [row.alias, Number(row.rank)]), [["Sample Beta", 1], ["Sample Private", 3]]);
      assert.equal(Number(rows[0].score), 160);
    });
  } finally {
    await db.exec("rollback");
  }
});

test("a correction inherits historical demographics and defaults to historical bodyweight", async () => {
  await db.exec("begin");
  try {
    await as("authenticated", privateMember, async () => {
      const [original] = await query(`
        select a.id,a.bodyweight_kg from public.lift_attempts a join public.exercises e on e.id = a.exercise_id
        where e.slug = 'flat-bench'`);
      await query("select public.update_profile('Sample Private','female','40-49',44,85,false)");
      const [replacement] = await query(`
        select public.submit_attempt('flat-bench',125,date '2025-01-01',
          '20000000-0000-4000-8000-000000000004',null,null,$1) as id`, [original.id]);
      const [snapshot] = await query(`
        select bodyweight_kg,age_category_snapshot,age_years_snapshot,sex_snapshot,status
        from public.lift_attempts where id = $1`, [replacement.id]);
      assert.deepEqual(snapshot, {
        bodyweight_kg: original.bodyweight_kg, age_category_snapshot: "30-39",
        age_years_snapshot: null, sex_snapshot: "prefer_not_to_say", status: "submitted",
      });
    });
  } finally {
    await db.exec("rollback");
  }
});

test("only explicit public bodyweight consent exposes current profile weight", async () => {
  const bodyweight = async () => (await query(
    "select score,bodyweight_kg from public.get_leaderboard('flat-bench','relative') where alias = 'Sample Alpha'",
  ))[0];

  await db.exec("begin");
  try {
    await as("anon", null, async () => {
      // The other tests rejected Alpha's only eligible bench result. Overall
      // and exercise consent are checked below using a fresh eligible lift.
      assert.equal(await bodyweight(), undefined);
    });
    await as("authenticated", alpha, async () => {
      await query("select public.submit_attempt('flat-bench',100,date '2025-01-01','20000000-0000-4000-8000-000000000005',80)");
    });
    await as("anon", null, async () => assert.equal((await bodyweight()).bodyweight_kg, null));
    await as("authenticated", alpha, async () => {
      await query("select public.update_profile('Sample Alpha','male','30-39',33,95,true,true)");
    });
    await as("anon", null, async () => {
      const row = await bodyweight();
      assert.equal(Number(row.bodyweight_kg), 95);
      assert.equal(Number(row.score), 125);
      assert.equal(Number((await query("select bodyweight_kg from public.get_leaderboard() where alias = 'Sample Alpha'"))[0].bodyweight_kg), 95);
    });
    await as("authenticated", alpha, async () => {
      await query("select public.update_profile('Sample Alpha','male','30-39',33,95,false,true)");
      assert.equal((await query("select bodyweight_consent_at from public.profiles"))[0].bodyweight_consent_at, null);
      await query("select public.update_profile('Sample Alpha','male','30-39',33,95,true)");
    });
    await as("anon", null, async () => assert.equal((await bodyweight()).bodyweight_kg, null));
  } finally {
    await db.exec("rollback");
  }
});

test("moderators get a restricted queue and cannot read members' raw notes", async () => {
  await as("anon", null, async () => {
    await assert.rejects(query("select * from public.admin_moderation_queue()"), { code: "42501" });
  });
  await as("authenticated", alpha, async () => {
    await assert.rejects(query("select * from public.admin_moderation_queue()"), { code: "42501" });
  });
  await as("authenticated", moderator, async () => {
    const rows = await query("select * from public.admin_moderation_queue()");
    assert.ok(rows.length > 0);
    assert.deepEqual(Object.keys(rows[0]).sort(), [
      "alias", "attempt_id", "exercise_name", "load_kg", "needs_review", "performed_on", "status",
    ]);
    assert.deepEqual(await query("select notes from public.lift_attempts"), []);
  });
});

test("export and deletion requests are member-scoped and final deletion is operator-only", async () => {
  await db.exec("begin");
  try {
    await as("anon", null, async () => {
      for (const name of ["request_account_deletion", "admin_deletion_requests", "export_my_data"]) {
        await db.exec("savepoint access_check");
        await assert.rejects(query(`select public.${name}()`), { code: "42501" });
        await db.exec("rollback to savepoint access_check");
      }
    });
    let requestId;
    await as("authenticated", alpha, async () => {
      await query("select public.request_account_deletion()");
      await query("select public.request_account_deletion()");
      const requests = await query("select id from public.account_deletion_requests");
      assert.equal(requests.length, 1);
      requestId = requests[0].id;
      const [{ export_my_data: data }] = await query("select public.export_my_data()");
      assert.equal(data.profile.id, alpha);
      assert.equal(data.deletion_request.id, requestId);
      assert.ok(data.attempts.length > 0);
      assert.ok(data.attempts.every((attempt) => attempt.user_id === alpha));
      assert.ok(data.moderation.length > 0);
      assert.deepEqual(Object.keys(data.moderation[0]).sort(), ["action", "attempt_id", "created_at"]);
    });
    await as("authenticated", beta, async () => {
      assert.deepEqual(await query("select id from public.account_deletion_requests"), []);
      const [{ export_my_data: data }] = await query("select public.export_my_data()");
      assert.equal(data.profile.id, beta);
      assert.equal(data.deletion_request, null);
    });
    await as("authenticated", moderator, async () => {
      assert.deepEqual(await query("select request_id from public.admin_deletion_requests()"), [{ request_id: requestId }]);
      assert.deepEqual(await query("select id from public.account_deletion_requests"), []);
      await db.exec("savepoint access_check");
      await assert.rejects(query("select private.complete_account_deletion($1)", [requestId]), { code: "42501" });
      await db.exec("rollback to savepoint access_check");
    });

    await query("select private.complete_account_deletion($1)", [requestId]);
    for (const [table, column] of [
      ["auth.users", "id"], ["public.profiles", "id"],
      ["public.lift_attempts", "user_id"], ["public.account_deletion_requests", "user_id"],
    ]) {
      assert.deepEqual(await query(`select * from ${table} where ${column} = $1`, [alpha]), []);
    }
    assert.deepEqual(await query("select alias from public.get_leaderboard('weighted-pull-up') where alias = 'Sample Alpha'"), []);
  } finally {
    await db.exec("rollback");
  }
});
