import json
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from .models import AppSetting, Profile, RecurrenceRule, Skill, SkillResource, Task, UserSkill
from .services.drift_engine import recalculate_parent_rollups


def seed_if_empty(db: Session) -> None:
    if db.query(Profile).count() > 0:
        return

    now = datetime.now(timezone.utc)

    # Default parent PIN
    db.add(AppSetting(key="parent_pin", value="1234"))

    # Profiles
    adult = Profile(name="Jordan", role="adult", avatar_color="#0d9488")
    preteen = Profile(name="Sam", role="preteen", avatar_color="#d97706")
    db.add_all([adult, preteen])
    db.flush()

    # Skills
    skills_data = [
        ("Aerophone", "Music", [("Beginner Breath & Fingering Guide", "https://example.com/aerophone", "active")]),
        ("Bass", "Music", [("12-Bar Blues Walking Basslines", "https://example.com/bass", "queued")]),
        ("Treble Clef", "Music", [("Tenuto Note Reading Drill", "Tenuto App", "active")]),
        ("Finnish", "Languages", [("Yle Selkouutiset Easy Finnish", "https://yle.fi", "queued")]),
        ("Japanese", "Languages", [("WaniKani / Kana Review", "WaniKani", "active")]),
        ("New Recipes", "Kitchen", [("One-Pan Miso Glazed Salmon", "NYT Cooking", "queued")]),
        ("Organization", "School/Life", [("10-Minute Sunday Reset Checklist", None, "active")]),
    ]

    skill_objs = {}
    for name, cat, res_list in skills_data:
        s = Skill(name=name, category=cat)
        db.add(s)
        db.flush()
        skill_objs[name] = s
        for r_title, r_url, r_status in res_list:
            db.add(SkillResource(skill_id=s.id, title=r_title, url_or_app=r_url, status=r_status))

    # UserSkill cells
    adult_cells = {
        "Aerophone": (9, 65, "Play minor pentatonic smoothly at 90bpm", "habit", "5m long tones + 1 melody", 3, now - timedelta(days=2)),
        "Bass": (5, 40, "Lock in 16th-note mute grooves", "sprout", "5m metronome root-fifth drill", 2, now - timedelta(days=9)),
        "Treble Clef": (3, 25, "Read 2-octave C major without ledger hesitation", "sprout", "3m flashcard sight-reading", 2, now - timedelta(days=5)),
        "Finnish": (1, 50, "Master 20 everyday greetings & numbers", "seed", "5m Duolingo or 5 flashcards", 3, now - timedelta(days=12)),
        "Japanese": (4, 80, "Read Hiragana/Katakana menus fluently", "sprout", "5m Kana review", 4, now - timedelta(days=1)),
        "New Recipes": (6, 30, "Cook 1 new weeknight sauce from scratch", "habit", "5m pick & bookmark recipe", 1, now - timedelta(days=14)),
        "Organization": (5, 55, "Keep kitchen counter clear 5 days/week", "habit", "5m surface reset", 4, now - timedelta(days=3)),
    }
    preteen_cells = {
        "Aerophone": (2, 40, "Play 3-note warm-up song", "sprout", "5m mouthpiece + 3 notes", 3, now - timedelta(days=1)),
        "Bass": (0, 0, "Try plucking open E and A strings", "seed", "5m open-string rhythm", 1, None),
        "Treble Clef": (4, 70, "Name notes on lines & spaces in 30s", "sprout", "3m Tenuto drill", 3, now - timedelta(days=2)),
        "Finnish": (0, 0, "Learn 'kiitos' and 'hei'", "seed", "3m listen & repeat", 1, None),
        "Japanese": (2, 35, "Recognize 15 Hiragana characters", "sprout", "5m Kana matching", 2, now - timedelta(days=4)),
        "New Recipes": (3, 60, "Make scrambled eggs + toast solo", "sprout", "5m prep ingredients", 1, now - timedelta(days=6)),
        "Organization": (3, 45, "Pack backpack night before", "sprout", "5m desk & bag check", 5, now - timedelta(days=1)),
    }

    for name, (lvl, pct, note, ramp, mvs, tpw, last_p) in adult_cells.items():
        db.add(UserSkill(
            user_id=adult.id,
            skill_id=skill_objs[name].id,
            level=lvl,
            bar_progress_pct=pct,
            next_bar_note=note,
            ramp_stage=ramp,
            mvs_description=mvs,
            target_per_week=tpw,
            last_practiced_at=last_p,
        ))
    for name, (lvl, pct, note, ramp, mvs, tpw, last_p) in preteen_cells.items():
        db.add(UserSkill(
            user_id=preteen.id,
            skill_id=skill_objs[name].id,
            level=lvl,
            bar_progress_pct=pct,
            next_bar_note=note,
            ramp_stage=ramp,
            mvs_description=mvs,
            target_per_week=tpw,
            last_practiced_at=last_p,
        ))

    # Multi-step adult project: Get oil changed
    oil_project = Task(
        title="Get oil changed",
        notes="Regular 5,000-mile synthetic oil service",
        status="active",
        assignee_id=adult.id,
        energy_level="med",
        last_touched_at=now - timedelta(days=3),
    )
    db.add(oil_project)
    db.flush()

    sub1 = Task(title="Check mileage", status="done", parent_id=oil_project.id, assignee_id=adult.id, progress_pct=100, manual_est_mins=5, energy_level="low")
    sub2 = Task(title="Find coupon", status="active", parent_id=oil_project.id, assignee_id=adult.id, progress_pct=40, manual_est_mins=10, energy_level="low", last_touched_at=now - timedelta(days=3))
    sub3 = Task(title="Book appointment", status="active", parent_id=oil_project.id, assignee_id=adult.id, progress_pct=0, manual_est_mins=15, energy_level="med")
    db.add_all([sub1, sub2, sub3])
    db.flush()
    recalculate_parent_rollups(db, oil_project.id)

    # Rolling chore
    hvac = Task(
        title="Replace HVAC air filter",
        notes="16x25x1 MERV 11",
        status="active",
        assignee_id=adult.id,
        manual_est_mins=15,
        energy_level="low",
        last_touched_at=now - timedelta(days=10),
    )
    db.add(hvac)
    db.flush()
    db.add(RecurrenceRule(task_id=hvac.id, mode="rolling", interval_days=90))

    # Daily touch goal task
    garage = Task(
        title="Clear garage workbench",
        notes="Just 15m a day until clear",
        status="active",
        assignee_id=adult.id,
        progress_pct=35,
        daily_goal_mins=15,
        manual_est_mins=45,
        energy_level="med",
        last_touched_at=now - timedelta(days=2),
    )
    db.add(garage)

    # Quick-finish task
    laundry = Task(
        title="Fold laundry basket",
        status="active",
        assignee_id=adult.id,
        progress_pct=75,
        manual_est_mins=10,
        energy_level="low",
        last_touched_at=now - timedelta(days=1),
    )
    db.add(laundry)

    # Preteen routines
    p_music = Task(
        title="Music Practice (15m)",
        status="active",
        assignee_id=preteen.id,
        skill_id=skill_objs["Aerophone"].id,
        session_size="standard",
        daily_goal_mins=15,
        manual_est_mins=15,
        energy_level="med",
    )
    p_read = Task(
        title="Reading (20m)",
        status="active",
        assignee_id=preteen.id,
        daily_goal_mins=20,
        manual_est_mins=20,
        energy_level="low",
    )
    p_school = Task(
        title="Schoolwork Check-in",
        status="active",
        assignee_id=preteen.id,
        manual_est_mins=15,
        energy_level="med",
    )
    p_chores = Task(
        title="Feed Pets & Tidy Desk",
        status="active",
        assignee_id=preteen.id,
        manual_est_mins=10,
        energy_level="low",
    )
    db.add_all([p_music, p_read, p_school, p_chores])
    db.flush()
    db.add(RecurrenceRule(task_id=p_music.id, mode="fixed", days_of_week=json.dumps(["mon", "wed", "fri"])))
    db.add(RecurrenceRule(task_id=p_read.id, mode="fixed", interval_days=1))
    db.add(RecurrenceRule(task_id=p_chores.id, mode="fixed", interval_days=1))

    # Brain Dump inbox items
    db.add_all([
        Task(title="Look into compost bin for backyard", status="inbox", energy_level="low", manual_est_mins=15),
        Task(title="Research acoustic foam panels for music corner", status="inbox", energy_level="med", manual_est_mins=30),
    ])

    db.commit()
