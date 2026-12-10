// Contribute: a short, skippable question flow (CD1) that
// recommends curated WordPress Contributor Teams (CD2) with the full
// plain-language explanation each one needs (CD3), plus the Quest tie-in
// (CD4).

import { track } from './analytics.js';
import { CONTRIB_TEAMS, CONTRIB_QUESTION_TAGS } from './contrib-teams.js';
import { kvGet, kvSet, setQuestComplete } from './db.js';
import { lineIcon } from './line-icon.js';
import { contributePrefill, onboardingWithContributorDay } from './profile-sync.js';
import { webUrl } from './safe-url.js';
import { fill, render } from './template.js';

export async function renderContribute(root) {
  const tagsEl = document.getElementById('contrib-tags');
  if (!tagsEl) return;

  const eventId = Number(root.dataset.eventId);
  const { contributorDayQuestId, tables = [] } = JSON.parse(document.getElementById('contribute-data').textContent);
  tablesByTeam = groupTables(tables);
  renderTables(tables);
  const selected = new Set();

  tagsEl.replaceChildren(
    ...CONTRIB_QUESTION_TAGS.map((t) =>
      render('tpl-contribute-chip', { chip: { text: t.label, attrs: { 'data-tag': t.key } } })
    )
  );

  const setChip = (chip, on) => {
    chip.classList.toggle('chip--selected', on);
    chip.setAttribute('aria-pressed', String(on));
  };

  tagsEl.querySelectorAll('[data-tag]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const key = chip.dataset.tag;
      selected.has(key) ? selected.delete(key) : selected.add(key);
      setChip(chip, selected.has(key));
    });
  });

  // What they told the picker's onboarding card: "What describes you?"
  // answers the questions in advance (they can still change them), and the
  // Contributor Day answer is shown here and can be changed (profile-sync.js).
  let onboarding = null;
  try {
    onboarding = await kvGet('onboarding');
  } catch {
    // Storage unavailable: nothing pre-selected, as before.
  }

  contributePrefill(onboarding, CONTRIB_QUESTION_TAGS.map((t) => t.key)).forEach((key) => {
    selected.add(key);
    const chip = tagsEl.querySelector(`[data-tag="${key}"]`);
    if (chip) setChip(chip, true);
  });

  setupContributorDay(onboarding?.attendingContributorDay ?? null, setChip);

  document.getElementById('contrib-see-teams').addEventListener('click', () => {
    showMatches([...selected], eventId, contributorDayQuestId);
  });

  document.getElementById('contrib-retry').addEventListener('click', () => {
    track('contribute_retry');
    document.getElementById('contrib-results').hidden = true;
    document.getElementById('contrib-questions').hidden = false;
  });

  const dialog = document.getElementById('contrib-team-detail');
  dialog.querySelector('[data-action="close"]').addEventListener('click', () => dialog.close());

  renderAllTeams(eventId, contributorDayQuestId);
}

// What the note under "Going to Contributor Day?" says for each answer.
const CONTRIBUTOR_DAY_NOTES = {
  yes: 'Nice. Pick what you enjoy below to see which tables to head for. Many WordCamps ask you to register for Contributor Day separately, so check that you have.',
  no: 'No problem. Have a look anyway: most teams also work online, any time you like.',
  null: "It's a hands-on day improving WordPress. You don't need to code, and every table welcomes beginners.",
};

function setupContributorDay(answer, setChip) {
  const box = document.getElementById('contrib-day');
  if (!box) return;

  const note = box.querySelector('[data-contrib-day-note]');
  const show = (value) => {
    box.querySelectorAll('[data-contrib-day]').forEach((chip) => setChip(chip, (chip.dataset.contribDay || null) === value));
    note.textContent = CONTRIBUTOR_DAY_NOTES[value] ?? CONTRIBUTOR_DAY_NOTES.null;
  };

  show(answer);

  box.querySelectorAll('[data-contrib-day]').forEach((chip) => {
    chip.addEventListener('click', async () => {
      const value = chip.dataset.contribDay || null;
      show(value);
      try {
        await kvSet('onboarding', onboardingWithContributorDay(await kvGet('onboarding'), value));
      } catch {
        // Not remembered this time; the page still shows the choice.
      }
    });
  });
}

// Contributor Day tables the organizers entered (ContributorTable), by team id.
let tablesByTeam = new Map();

/** team id → its tables; "other" tables aren't tied to a curated team. */
export function groupTables(tables) {
  const map = new Map();
  (tables ?? []).forEach((t) => {
    if (!t || t.team === 'other') return;
    map.set(t.team, [...(map.get(t.team) ?? []), t]);
  });
  return map;
}

/** "Floor 2 · Hall B · Table 5 · Leads: Asha, Ravi" for one team's tables. */
export function whereText(tables) {
  return (tables ?? [])
    .map((t) => [t.place, t.leads?.length ? `Leads: ${t.leads.join(', ')}` : ''].filter(Boolean).join(' · '))
    .filter(Boolean)
    .join(' | ');
}

/** One table lead's card. Their links and photo come from organizers and scraped pages: web addresses only. */
export function renderLeadCard(lead) {
  const alsoLeads = Array.isArray(lead.also_leads) ? lead.also_leads.filter(Boolean) : [];
  const el = render('tpl-contribute-lead-card', {
    name: lead.name,
    'also-leads': alsoLeads.length ? `Also leads: ${alsoLeads.join(', ')}` : null,
    designation: lead.designation || null,
    bio: lead.bio || null,
    initial: lead.name ? lead.name.charAt(0).toUpperCase() : '?',
  });

  const avatarImg = el.querySelector('[data-slot="avatar"]');
  const initialEl = el.querySelector('[data-slot="initial"]');

  const avatar = webUrl(lead.avatar);
  if (avatar) {
    avatarImg.src = avatar;
    avatarImg.onerror = () => {
      avatarImg.remove();
      if (initialEl) initialEl.style.display = 'flex';
    };
    if (initialEl) initialEl.style.display = 'none';
  } else {
    avatarImg?.remove();
    if (initialEl) initialEl.style.display = 'flex';
  }

  const linksBox = el.querySelector('[data-slot="links"]');
  if (linksBox) {
    const linkItems = [];
    const profileUrl = webUrl(lead.url);
    if (profileUrl) {
      const a = document.createElement('a');
      a.className = 'contrib-lead-link';
      a.href = profileUrl;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'Speaker profile';
      linkItems.push(a);
    }
    (Array.isArray(lead.links) ? lead.links : []).forEach((l) => {
      const href = webUrl(l?.url);
      if (!href) return;
      const a = document.createElement('a');
      a.className = 'contrib-lead-link';
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener';
      const label = typeof l.type === 'string' && l.type ? l.type.charAt(0).toUpperCase() + l.type.slice(1) : 'Link';
      a.textContent = label;
      linkItems.push(a);
    });
    if (linkItems.length > 0) {
      linksBox.replaceChildren(...linkItems);
    } else {
      linksBox.remove();
    }
  }

  return el;
}

function leadIdentityKey(lead) {
  if (lead?.roster_id) return `id:${lead.roster_id}`;
  return `name:${String(lead?.name || '').trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

function enrichCrossTableLeads(tables) {
  const tablesByLead = new Map();
  tables.forEach((t, idx) => {
    const tName = t.name || t.team || '';
    (t.lead_details || []).forEach((lead) => {
      const key = leadIdentityKey(lead);
      if (!tablesByLead.has(key)) tablesByLead.set(key, []);
      tablesByLead.get(key).push({ idx, name: tName });
    });
  });

  return tables.map((t, idx) => {
    if (!t.lead_details?.length) return t;
    return {
      ...t,
      lead_details: t.lead_details.map((lead) => {
        if (Array.isArray(lead.also_leads) && lead.also_leads.length) return lead;
        const others = (tablesByLead.get(leadIdentityKey(lead)) || [])
          .filter((entry) => entry.idx !== idx && entry.name)
          .map((entry) => entry.name);
        return others.length ? { ...lead, also_leads: [...new Set(others)] } : lead;
      }),
    };
  });
}

function renderTables(tables) {
  const section = document.getElementById('contrib-tables');
  if (!section || !tables.length) return;

  const enriched = enrichCrossTableLeads(tables);

  const tableNodes = enriched.map((t) => {
    const hasDetails = Boolean(t.lead_details?.length);
    const hasLeads = Boolean(t.leads?.length);
    const pointers = Array.isArray(t.pointers) ? t.pointers.filter(Boolean) : [];
    const hasPointers = pointers.length > 0;

    const el = render('tpl-contribute-table', {
      team: t.name,
      level: t.level_label
        ? { text: t.level_label, class: { [`contrib-table__level--${t.level}`]: Boolean(t.level) } }
        : null,
      place: Boolean(t.place),
      'place-text': t.place,
      'pointers-box': hasPointers,
      'leads-box': hasDetails,
      leads: !hasDetails && hasLeads,
      'leads-text': hasLeads ? `Table ${t.leads.length === 1 ? 'lead' : 'leads'}: ${t.leads.join(', ')}` : '',
      note: t.note || null,
    });

    if (hasPointers) {
      const pointersList = el.querySelector('[data-slot="pointers-list"]');
      if (pointersList) {
        pointersList.replaceChildren(...pointers.map((text) => {
          const li = document.createElement('li');
          li.textContent = text;
          return li;
        }));
      }
    }

    if (hasDetails) {
      const list = el.querySelector('[data-slot="leads-list"]');
      if (list) {
        list.replaceChildren(...t.lead_details.map(renderLeadCard));
      }
    }
    return el;
  });

  document.getElementById('contrib-tables-list').replaceChildren(...tableNodes);
  section.hidden = false;
}

function scoreTeam(team, answers) {
  if (answers.length === 0) return 0;
  return team.matches.filter((m) => answers.includes(m)).length;
}

function showMatches(answers, eventId, questId) {
  // The answers are picks from a fixed, curated list and aren't stored
  // anywhere — a signal for which contribution areas attendees lean toward.
  track('contribute_matches_view', { answer_count: answers.length, answers: [...answers].sort().join(',') });

  document.getElementById('contrib-questions').hidden = true;
  const resultsEl = document.getElementById('contrib-results');
  resultsEl.hidden = false;

  const ranked = [...CONTRIB_TEAMS].sort((a, b) => scoreTeam(b, answers) - scoreTeam(a, answers));
  const top = answers.length > 0 ? ranked.slice(0, 3) : CONTRIB_TEAMS.slice(0, 3);

  const listEl = document.getElementById('contrib-team-list');
  listEl.replaceChildren(...top.map(teamCard));
  wireTeamCards(listEl, eventId, questId, 'matches');
}

function renderAllTeams(eventId, questId) {
  const el = document.getElementById('contrib-all-list');
  el.replaceChildren(...CONTRIB_TEAMS.map(teamCard));
  wireTeamCards(el, eventId, questId, 'all');
}

function teamCard(team) {
  const where = whereText(tablesByTeam.get(team.id));

  return render('tpl-contribute-team-card', {
    card: { attrs: { 'data-team-id': team.id } },
    emoji: lineIcon(team.icon),
    name: team.name,
    desc: team.description,
    table: Boolean(where),
    'table-text': where,
  });
}

function wireTeamCards(container, eventId, questId, source) {
  container.querySelectorAll('[data-team-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const team = CONTRIB_TEAMS.find((t) => t.id === btn.dataset.teamId);
      track('contribute_team_view', { team_id: team.id, team_name: team.name, source });
      showTeamDetail(team, eventId, questId);
    });
  });
}

async function showTeamDetail(team, eventId, questId) {
  const dialog = document.getElementById('contrib-team-detail');

  fill(dialog, {
    'badge-technical': { attrs: { hidden: !team.technical } },
    'badge-plain': { attrs: { hidden: team.technical } },
    emoji: lineIcon(team.icon),
    name: team.name,
    description: team.description,
    'who-it-suits': team.whoItSuits,
    'beginner-task': team.beginnerTask,
    'at-the-table': team.atTheTable,
    where: { attrs: { hidden: !whereText(tablesByTeam.get(team.id)) } },
    'where-text': whereText(tablesByTeam.get(team.id)),
  });

  const teamTables = tablesByTeam.get(team.id) || [];
  const teamPointers = [...new Set(teamTables.flatMap((t) => (Array.isArray(t.pointers) ? t.pointers.filter(Boolean) : [])))];
  const pointersBox = dialog.querySelector('[data-slot="team-pointers"]');
  const pointersList = dialog.querySelector('[data-slot="team-pointers-list"]');
  if (pointersBox && pointersList) {
    if (teamPointers.length > 0) {
      pointersList.replaceChildren(...teamPointers.map((text) => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      pointersBox.hidden = false;
    } else {
      pointersBox.hidden = true;
    }
  }

  const dedupedLeads = [];
  const seenKeys = new Set();
  teamTables.flatMap((t) => t.lead_details || []).forEach((lead) => {
    const key = leadIdentityKey(lead);
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    dedupedLeads.push(lead);
  });

  const teamLeadsBox = dialog.querySelector('[data-slot="team-leads"]');
  const teamLeadsList = dialog.querySelector('[data-slot="team-leads-list"]');
  if (teamLeadsBox && teamLeadsList) {
    if (dedupedLeads.length > 0) {
      teamLeadsList.replaceChildren(...dedupedLeads.map(renderLeadCard));
      teamLeadsBox.hidden = false;
    } else {
      const plainLeads = [...new Set(teamTables.flatMap((t) => t.leads || []))];
      if (plainLeads.length > 0) {
        const p = document.createElement('p');
        p.style.color = 'var(--c-muted)';
        p.textContent = plainLeads.join(', ');
        teamLeadsList.replaceChildren(p);
        teamLeadsBox.hidden = false;
      } else {
        teamLeadsBox.hidden = true;
      }
    }
  }

  dialog.showModal();

  // CD4: opening a team's detail is "learning what one team does" —
  // mark the linked Quest complete directly by its real ID (from the
  // server-embedded contribute-data, the Quest editor governs its text).
  if (questId) {
    await setQuestComplete(eventId, questId, true);
  }
}
