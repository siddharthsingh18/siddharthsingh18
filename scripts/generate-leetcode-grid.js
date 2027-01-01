#!/usr/bin/env node
"use strict";

/**
 * Generates dark and light animated SVG activity grids for a LeetCode profile
 * from the public LeetCode GraphQL API (https://leetcode.com/graphql).
 *
 * Usage:
 *   node scripts/generate-leetcode-grid.js              # Live fetch for motavirus -> assets/leetcode-grid-{dark,light}.svg
 *   node scripts/generate-leetcode-grid.js --sample     # Mock sample preview   -> assets/leetcode-grid-sample-{dark,light}.svg
 *
 * Environment options:
 *   LEETCODE_USERNAME   Target LeetCode handle (default: "motavirus")
 *   OUTPUT_DIR          Destination directory (default: "assets")
 */

const fs = require("node:fs");
const path = require("node:path");

const ENDPOINT = "https://leetcode.com/graphql";
const USERNAME = process.env.LEETCODE_USERNAME || "motavirus";
const OUT_DIR = path.resolve(process.cwd(), process.env.OUTPUT_DIR || "assets");
const REQUEST_TIMEOUT_MS = 15000;
const MAX_RETRIES = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Primary GraphQL query matching the required LeetCode fields
const PROFILE_QUERY = `
  query getLeetCodeActivity($username: String!, $year: Int) {
    matchedUser(username: $username) {
      username
      userCalendar(year: $year) {
        activeYears
        streak
        totalActiveDays
        submissionCalendar
      }
      submitStats {
        acSubmissionNum {
          difficulty
          count
        }
      }
    }
    userContestRanking(username: $username) {
      rating
      attendedContestsCount
      topPercentage
    }
  }
`;

// Optional secondary query for contest rating sparkline history (non-fatal if absent)
const CONTEST_HISTORY_QUERY = `
  query getContestHistory($username: String!) {
    userContestRankingHistory(username: $username) {
      attended
      rating
      contest {
        title
        startTime
      }
    }
  }
`;

const THEMES = {
  dark: {
    mode: "dark",
    bgStart: "#050816",
    bgEnd: "#0B1020",
    cardBg: "#0B1020",
    cardStroke: "#1E293B",
    textPrimary: "#F8FAFC",
    textSecondary: "#94A3B8",
    textMuted: "#64748B",
    ringTrack: "#1E293B",
    cyan: "#00C2FF",
    violet: "#8B5CF6",
    mint: "#00F5D4",
    orange: "#FFA116",
    sampleBg: "#1E1B4B",
    sampleStroke: "#FFA116",
    sampleText: "#FDE68A",
    shimmerColor: "#FFFFFF",
    shimmerOpacity: "0.14",
    levels: ["#111827", "#0E4D6E", "#00C2FF", "#8B5CF6", "#00F5D4"],
    cellEmptyStroke: "#1E293B",
    hotHaloStroke: "#00F5D4",
    todayStroke: "#FFFFFF",
  },
  light: {
    mode: "light",
    bgStart: "#FFFFFF",
    bgEnd: "#F1F5F9",
    cardBg: "#FFFFFF",
    cardStroke: "#CBD5E1",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    textMuted: "#64748B",
    ringTrack: "#E2E8F0",
    cyan: "#0284C7",
    violet: "#7C3AED",
    mint: "#059669",
    orange: "#D97706",
    sampleBg: "#FEF3C7",
    sampleStroke: "#D97706",
    sampleText: "#92400E",
    shimmerColor: "#0284C7",
    shimmerOpacity: "0.16",
    levels: ["#E2E8F0", "#BAE6FD", "#0284C7", "#7C3AED", "#059669"],
    cellEmptyStroke: "#CBD5E1",
    hotHaloStroke: "#059669",
    todayStroke: "#0F172A",
  },
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isoDateFromMs(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Queries LeetCode's GraphQL API with timeout and exponential backoff retries.
 */
async function postGraphQL(query, variables) {
  let lastError = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Referer: "https://leetcode.com/",
          Origin: "https://leetcode.com",
          "User-Agent":
            "Mozilla/5.0 (compatible; GitHubProfileLeetCodeGrid/1.0; +https://github.com/siddharthsingh18/siddharthsingh18)",
        },
        body: JSON.stringify({ query, variables }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }

      const json = await response.json();
      if (Array.isArray(json.errors) && json.errors.length > 0) {
        const msg = json.errors.map((e) => e.message).join("; ");
        throw new Error(`GraphQL error: ${msg}`);
      }
      if (!json.data) {
        throw new Error("GraphQL response missing data payload.");
      }

      return json.data;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        await sleep(1500 * Math.pow(2, attempt - 1));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(
    `Failed querying ${ENDPOINT} after ${MAX_RETRIES} attempts: ${lastError?.message || lastError}`,
  );
}

/**
 * Parses LeetCode's submissionCalendar JSON string into a UTC YYYY-MM-DD -> count map.
 */
function parseCalendarString(rawCalendar, targetMap) {
  if (typeof rawCalendar !== "string") {
    throw new Error("Expected userCalendar.submissionCalendar to be a JSON string.");
  }

  let parsed;
  try {
    parsed = JSON.parse(rawCalendar);
  } catch (err) {
    throw new Error(`Invalid submissionCalendar JSON: ${err.message}`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Unexpected submissionCalendar object shape.");
  }

  for (const [tsKey, rawCount] of Object.entries(parsed)) {
    const tsSec = Number(tsKey);
    const count = Number(rawCount);
    if (!Number.isFinite(tsSec) || !Number.isFinite(count) || count < 0) continue;
    const dayKey = isoDateFromMs(tsSec * 1000);
    targetMap.set(dayKey, (targetMap.get(dayKey) || 0) + count);
  }
}

/**
 * Fetches live LeetCode stats for USERNAME and normalizes all required fields.
 * Throws cleanly if matchedUser, userCalendar, or submitStats are missing/null.
 */
async function fetchLiveProfileData(username) {
  const now = new Date();
  const currentYear = now.getUTCFullYear();

  const primary = await postGraphQL(PROFILE_QUERY, { username, year: null });
  const user = primary.matchedUser;

  if (!user) {
    throw new Error(`LeetCode user "${username}" not found (matchedUser was null).`);
  }
  if (!user.userCalendar || user.userCalendar.submissionCalendar == null) {
    throw new Error(`LeetCode user "${username}" returned null userCalendar.`);
  }
  if (!user.submitStats || !Array.isArray(user.submitStats.acSubmissionNum)) {
    throw new Error(`LeetCode user "${username}" returned missing submitStats.acSubmissionNum.`);
  }

  const dailyCounts = new Map();
  parseCalendarString(user.userCalendar.submissionCalendar, dailyCounts);

  // Merge prior calendar year if activeYears has it and 53-week window crosses Jan 1
  const prevYear = currentYear - 1;
  const activeYears = Array.isArray(user.userCalendar.activeYears)
    ? user.userCalendar.activeYears
    : [];
  if (activeYears.includes(prevYear)) {
    try {
      const prevData = await postGraphQL(PROFILE_QUERY, { username, year: prevYear });
      const prevCal = prevData?.matchedUser?.userCalendar?.submissionCalendar;
      if (typeof prevCal === "string") {
        const prevMap = new Map();
        parseCalendarString(prevCal, prevMap);
        for (const [k, v] of prevMap.entries()) {
          if (!dailyCounts.has(k)) dailyCounts.set(k, v);
        }
      }
    } catch {
      // Non-fatal: keep the primary rolling calendar if secondary year lookup fails
    }
  }

  let contestHistory = [];
  if (
    primary.userContestRanking &&
    Number(primary.userContestRanking.attendedContestsCount) > 0
  ) {
    try {
      const histData = await postGraphQL(CONTEST_HISTORY_QUERY, { username });
      const rawHistory = histData?.userContestRankingHistory;
      if (Array.isArray(rawHistory)) {
        contestHistory = rawHistory
          .filter((item) => item && item.attended && Number.isFinite(Number(item.rating)))
          .slice(-16)
          .map((item) => ({
            rating: Math.round(Number(item.rating)),
            title: item.contest?.title || "",
          }));
      }
    } catch {
      // Optional sparkline: omit cleanly if contest history is unavailable
      contestHistory = [];
    }
  }

  return normalizeStats({
    username: user.username || username,
    isSample: false,
    now,
    streak: Number(user.userCalendar.streak) || 0,
    totalActiveDays: Number(user.userCalendar.totalActiveDays) || 0,
    acSubmissionNum: user.submitStats.acSubmissionNum,
    dailyCounts,
    contestRanking: primary.userContestRanking || null,
    contestHistory,
  });
}

/**
 * Generates deterministic mock data strictly for --sample previews.
 */
function buildSampleData(username) {
  const now = new Date("2027-01-02T12:00:00Z");
  const todayUtcMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const dailyCounts = new Map();

  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let active = 0;
  for (let offset = 370; offset >= 0; offset--) {
    const dayMs = todayUtcMs - offset * DAY_MS;
    const key = isoDateFromMs(dayMs);
    let count = 0;

    if (offset < 18) {
      count = offset === 0 ? 5 : 1 + Math.floor(nextRand() * 6);
    } else if (nextRand() > 0.36) {
      const r = nextRand();
      if (r > 0.92) count = 8 + Math.floor(nextRand() * 5);
      else if (r > 0.72) count = 4 + Math.floor(nextRand() * 4);
      else if (r > 0.4) count = 2 + Math.floor(nextRand() * 2);
      else count = 1;
    }

    if (count > 0) {
      dailyCounts.set(key, count);
      active++;
    }
  }

  return normalizeStats({
    username,
    isSample: true,
    now,
    streak: 18,
    totalActiveDays: active,
    acSubmissionNum: [
      { difficulty: "All", count: 512 },
      { difficulty: "Easy", count: 184 },
      { difficulty: "Medium", count: 256 },
      { difficulty: "Hard", count: 72 },
    ],
    dailyCounts,
    contestRanking: {
      rating: 1642.5,
      attendedContestsCount: 14,
      topPercentage: 18.4,
    },
    contestHistory: [
      1480, 1502, 1495, 1528, 1554, 1541, 1579, 1604, 1592, 1618, 1631, 1643,
    ].map((rating, idx) => ({ rating, title: `Sample Contest ${idx + 1}` })),
  });
}

/**
 * Buckets daily counts into a 53-week (7 rows, Sunday-first) matrix and computes
 * dynamic intensity levels plus the top-10% hot cell threshold.
 */
function normalizeStats(input) {
  const byDiff = { All: 0, Easy: 0, Medium: 0, Hard: 0 };
  for (const row of input.acSubmissionNum) {
    if (row && Object.prototype.hasOwnProperty.call(byDiff, row.difficulty)) {
      byDiff[row.difficulty] = Number(row.count) || 0;
    }
  }
  if (byDiff.All === 0) {
    byDiff.All = byDiff.Easy + byDiff.Medium + byDiff.Hard;
  }

  const todayUtcMs = Date.UTC(
    input.now.getUTCFullYear(),
    input.now.getUTCMonth(),
    input.now.getUTCDate(),
  );
  const todayDow = new Date(todayUtcMs).getUTCDay(); // 0 = Sun ... 6 = Sat
  const currentSundayMs = todayUtcMs - todayDow * DAY_MS;
  const startSundayMs = currentSundayMs - 52 * 7 * DAY_MS;

  const cells = [];
  const positiveCounts = [];

  for (let col = 0; col < 53; col++) {
    for (let row = 0; row < 7; row++) {
      const cellMs = startSundayMs + (col * 7 + row) * DAY_MS;
      if (cellMs > todayUtcMs) continue;
      const dateStr = isoDateFromMs(cellMs);
      const count = input.dailyCounts.get(dateStr) || 0;
      if (count > 0) positiveCounts.push(count);
      cells.push({
        col,
        row,
        dateStr,
        count,
        isToday: cellMs === todayUtcMs,
      });
    }
  }

  positiveCounts.sort((a, b) => a - b);
  const quantile = (q) => {
    if (positiveCounts.length === 0) return 0;
    const idx = Math.min(
      positiveCounts.length - 1,
      Math.floor(q * (positiveCounts.length - 1)),
    );
    return positiveCounts[idx];
  };

  const q25 = Math.max(1, quantile(0.25));
  const q50 = Math.max(q25 + 1, quantile(0.5));
  const q75 = Math.max(q50 + 1, quantile(0.75));
  const hotThreshold =
    positiveCounts.length >= 5 ? Math.max(2, quantile(0.9)) : Infinity;

  for (const cell of cells) {
    if (cell.count <= 0) {
      cell.level = 0;
      cell.isHot = false;
    } else {
      if (cell.count <= q25) cell.level = 1;
      else if (cell.count <= q50) cell.level = 2;
      else if (cell.count <= q75) cell.level = 3;
      else cell.level = 4;
      cell.isHot = cell.count >= hotThreshold;
    }
  }

  const monthLabels = [];
  let lastMonth = -1;
  for (let col = 0; col < 53; col++) {
    const colDate = new Date(startSundayMs + col * 7 * DAY_MS);
    const m = colDate.getUTCMonth();
    if (m !== lastMonth) {
      monthLabels.push({ col, label: MONTH_NAMES[m] });
      lastMonth = m;
    }
  }
  if (monthLabels.length >= 2 && monthLabels[1].col - monthLabels[0].col < 3) {
    monthLabels.shift();
  }

  return {
    username: input.username,
    isSample: Boolean(input.isSample),
    updatedDate: isoDateFromMs(todayUtcMs),
    streak: input.streak,
    totalActiveDays: input.totalActiveDays,
    solved: byDiff,
    cells,
    monthLabels,
    contestRanking: input.contestRanking,
    contestHistory: input.contestHistory || [],
  };
}

/**
 * Generates a clipPath definition and vertical count-up reel so each metric
 * renders accurately at t=0, animates through steps, and settles on the real API count.
 */
function buildCountUpMetric(x, y, finalValue, cssClass, clipId, fontSize, reelClass) {
  const num = Math.max(0, Math.round(finalValue));
  const step1 = Math.round(num * 0.35);
  const step2 = Math.round(num * 0.72);
  const lineH = 44;
  const clipH = Math.round(fontSize * 1.32);

  const clipDef = `<clipPath id="${clipId}">
      <rect x="${x - 2}" y="${y - fontSize - 2}" width="92" height="${clipH}"/>
    </clipPath>`;

  const groupMarkup = `<g clip-path="url(#${clipId})">
      <g class="${reelClass}">
        <text x="${x}" y="${y}" class="${cssClass}">${num}</text>
        <text x="${x}" y="${y + lineH}" class="${cssClass}">${step2}</text>
        <text x="${x}" y="${y + lineH * 2}" class="${cssClass}">${step1}</text>
      </g>
    </g>`;

  return { clipDef, groupMarkup };
}

/**
 * Renders an optional compact contest rating sparkline when >= 2 history points exist.
 */
function renderContestSparkline(stats, theme) {
  const ratingObj = stats.contestRanking;
  const hasRating =
    ratingObj &&
    Number.isFinite(Number(ratingObj.rating)) &&
    Number(ratingObj.attendedContestsCount) > 0;

  if (!hasRating) return "";

  const rating = Math.round(Number(ratingObj.rating));
  const contests = Number(ratingObj.attendedContestsCount);
  const topPct = Number.isFinite(Number(ratingObj.topPercentage))
    ? ` · Top ${Number(ratingObj.topPercentage).toFixed(1)}%`
    : "";

  const points = stats.contestHistory;
  let sparkSvg = "";
  if (points.length >= 2) {
    const vals = points.map((p) => p.rating);
    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);
    const w = 96;
    const h = 28;
    const coords = vals.map((v, i) => {
      const px = (i / (vals.length - 1)) * w;
      const py = h - ((v - minV) / span) * (h - 6) - 3;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    });
    const last = coords[coords.length - 1].split(",");
    sparkSvg = `
      <g transform="translate(822 44)">
        <polyline fill="none" stroke="${theme.cyan}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(" ")}" class="spark-line"/>
        <circle cx="${last[0]}" cy="${last[1]}" r="3.2" fill="${theme.mint}"/>
      </g>`;
  }

  return `
    <g>
      <rect x="688" y="24" width="248" height="64" rx="12" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>
      <text x="702" y="42" class="meta-label">CONTEST RATING</text>
      <text x="702" y="65" class="contest-val">${rating}</text>
      <text x="702" y="80" class="muted-sm">${contests}x${escapeXml(topPct)}</text>
      ${sparkSvg}
    </g>`;
}

/**
 * Generates the complete self-contained animated SVG string for a given theme.
 */
function renderSvg(stats, theme) {
  const width = 960;
  const height = 424;

  const totalSolved = Math.max(1, stats.solved.All);
  const easyFrac = stats.solved.Easy / totalSolved;
  const medFrac = stats.solved.Medium / totalSolved;
  const hardFrac = stats.solved.Hard / totalSolved;

  const ringR = 24;
  const ringC = 2 * Math.PI * ringR; // 150.796
  const easyOffset = (ringC * (1 - easyFrac)).toFixed(1);
  const medOffset = (ringC * (1 - medFrac)).toFixed(1);
  const hardOffset = (ringC * (1 - hardFrac)).toFixed(1);

  const countAll = buildCountUpMetric(44, 168, stats.solved.All, "stat-val", `clipAll-${theme.mode}`, 30, "count-reel-a");
  const countEasy = buildCountUpMetric(320, 162, stats.solved.Easy, "stat-sub-val", `clipEasy-${theme.mode}`, 24, "count-reel-b");
  const countMed = buildCountUpMetric(552, 162, stats.solved.Medium, "stat-sub-val", `clipMed-${theme.mode}`, 24, "count-reel-c");
  const countHard = buildCountUpMetric(784, 162, stats.solved.Hard, "stat-sub-val", `clipHard-${theme.mode}`, 24, "count-reel-d");

  // Grid placement on 8px rhythm: 53 columns * 16px pitch = 848px wide
  const gridOriginX = 76;
  const gridOriginY = 236;
  const pitchX = 16;
  const pitchY = 16;
  const cellSize = 12;

  const cellElements = [];
  const hotOverlays = [];
  let todayOverlay = "";

  for (const cell of stats.cells) {
    const x = gridOriginX + cell.col * pitchX;
    const y = gridOriginY + cell.row * pitchY;
    const fill = theme.levels[cell.level];
    const strokeAttr =
      cell.level === 0
        ? ` stroke="${theme.cellEmptyStroke}" stroke-width="0.8"`
        : "";
    const delayMs = 350 + cell.col * 22 + cell.row * 10; // ~1.2s diagonal wave starting after initial paint
    const countLabel =
      cell.count === 0
        ? "No submissions"
        : `${cell.count} submission${cell.count === 1 ? "" : "s"}`;

    cellElements.push(
      `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.4" fill="${fill}"${strokeAttr} class="cell" style="animation-delay:${delayMs}ms"><title>${cell.dateStr}: ${countLabel}</title></rect>`,
    );

    if (cell.isHot) {
      hotOverlays.push(
        `<rect x="${x - 1}" y="${y - 1}" width="${cellSize + 2}" height="${cellSize + 2}" rx="3.2" fill="none" stroke="${theme.hotHaloStroke}" stroke-width="1.3" class="hot-halo"/>`,
      );
    }

    if (cell.isToday) {
      todayOverlay = `<rect x="${x - 2}" y="${y - 2}" width="${cellSize + 4}" height="${cellSize + 4}" rx="3.8" fill="none" stroke="${theme.todayStroke}" stroke-width="1.8" class="today-ring"/>`;
    }
  }

  const monthTexts = stats.monthLabels
    .map(
      (m) =>
        `<text x="${gridOriginX + m.col * pitchX}" y="${gridOriginY - 12}" class="axis-label">${m.label}</text>`,
    )
    .join("");

  const contestBlock = renderContestSparkline(stats, theme);
  const streakX = contestBlock ? 604 : 780;
  const badgeX = contestBlock ? 476 : 644;
  const sampleBadge = stats.isSample
    ? `<g transform="translate(${badgeX} 36)">
        <rect width="112" height="24" rx="12" fill="${theme.sampleBg}" stroke="${theme.sampleStroke}" stroke-width="1.2"/>
        <text x="56" y="16" text-anchor="middle" class="sample-pill">SAMPLE DATA</text>
      </g>`
    : "";
  const streakCard = contestBlock
    ? `<g transform="translate(${streakX} 36)">
    <g class="flame">
      <path d="M10 1C12.5 5 16 7.5 16 12C16 15.5 13.3 18 10 18C6.7 18 4 15.5 4 12C4 9.6 5.2 7.5 7 6C7.2 8.2 8.5 9.2 9.5 9.2C8.5 6.8 9 3.5 10 1Z" fill="${theme.orange}"/>
      <path d="M10 9.5C11.4 11 12.2 12.2 12.2 13.7C12.2 15.1 11.2 16.1 10 16.1C8.8 16.1 7.8 15.1 7.8 13.7C7.8 12.2 8.7 11 10 9.5Z" fill="#FDE68A"/>
    </g>
    <text x="24" y="15" class="streak-val">${stats.streak}d</text>
    <text x="24" y="31" class="stat-note">streak</text>
  </g>`
    : `<g transform="translate(${streakX} 26)">
    <rect width="156" height="58" rx="12" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>
    <g transform="translate(16 19)">
      <g class="flame">
        <path d="M10 1C12.5 5 16 7.5 16 12C16 15.5 13.3 18 10 18C6.7 18 4 15.5 4 12C4 9.6 5.2 7.5 7 6C7.2 8.2 8.5 9.2 9.5 9.2C8.5 6.8 9 3.5 10 1Z" fill="${theme.orange}"/>
        <path d="M10 9.5C11.4 11 12.2 12.2 12.2 13.7C12.2 15.1 11.2 16.1 10 16.1C8.8 16.1 7.8 15.1 7.8 13.7C7.8 12.2 8.7 11 10 9.5Z" fill="#FDE68A"/>
      </g>
    </g>
    <text x="42" y="30" class="streak-val">${stats.streak} days</text>
    <text x="42" y="47" class="stat-note">current streak</text>
  </g>`;

  const headerSubtitle = `${stats.solved.All} problems solved · ${stats.totalActiveDays} active days · ${stats.streak} day streak`;
  const headerSubtitleText = escapeXml(headerSubtitle);

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="lc-title lc-desc">
  <title id="lc-title">${escapeXml(stats.username)} LeetCode Activity Grid${stats.isSample ? " (Sample Data)" : ""}</title>
  <desc id="lc-desc">${headerSubtitleText}. Easy ${stats.solved.Easy}, Medium ${stats.solved.Medium}, Hard ${stats.solved.Hard}.</desc>
  <defs>
    <linearGradient id="bg-${theme.mode}" x1="0" y1="0" x2="${width}" y2="${height}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${theme.bgStart}"/>
      <stop offset="100%" stop-color="${theme.bgEnd}"/>
    </linearGradient>
    <linearGradient id="borderFlow-${theme.mode}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.cyan}"/>
      <stop offset="50%" stop-color="${theme.violet}"/>
      <stop offset="100%" stop-color="${theme.mint}"/>
      <animateTransform attributeName="gradientTransform" type="rotate" from="0 0.5 0.5" to="360 0.5 0.5" dur="18s" repeatCount="indefinite"/>
    </linearGradient>
    <linearGradient id="shimmerGrad-${theme.mode}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${theme.shimmerColor}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${theme.shimmerColor}" stop-opacity="${theme.shimmerOpacity}"/>
      <stop offset="100%" stop-color="${theme.shimmerColor}" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="gridClip-${theme.mode}">
      <rect x="${gridOriginX - 4}" y="${gridOriginY - 4}" width="${53 * pitchX + 8}" height="${7 * pitchY + 8}" rx="6"/>
    </clipPath>
    ${countAll.clipDef}
    ${countEasy.clipDef}
    ${countMed.clipDef}
    ${countHard.clipDef}
    <style>
      .handle { font: 800 20px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textPrimary}; }
      .summary { font: 600 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textSecondary}; }
      .meta-label { font: 700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: 1.4px; fill: ${theme.textSecondary}; }
      .stat-val { font: 800 30px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textPrimary}; }
      .stat-sub-val { font: 800 24px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textPrimary}; }
      .stat-note { font: 600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textMuted}; }
      .ring-pct { font: 700 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textPrimary}; }
      .contest-val { font: 800 19px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.cyan}; }
      .streak-val { font: 800 19px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.orange}; }
      .muted-sm { font: 600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textSecondary}; }
      .axis-label { font: 600 11.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: ${theme.textMuted}; }
      .sample-pill { font: 800 10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: 1.1px; fill: ${theme.sampleText}; }

      .cell {
        transform-box: fill-box;
        transform-origin: center;
        animation: cellIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) both;
      }
      .shimmer-sweep {
        animation: shimmer 10s ease-in-out 2s infinite;
      }
      .hot-halo {
        animation: hotPulse 7s ease-in-out infinite;
      }
      .today-ring {
        animation: todayPulse 6s ease-in-out infinite;
      }
      .status-dot {
        animation: dotPulse 6s ease-in-out infinite;
      }
      .flame {
        transform-box: fill-box;
        transform-origin: bottom center;
        animation: flameFlicker 6s ease-in-out infinite;
      }
      .ring-track { fill: none; stroke: ${theme.ringTrack}; stroke-width: 5.5; }
      .ring-easy { fill: none; stroke: ${theme.mint}; stroke-width: 5.5; stroke-linecap: round; stroke-dasharray: ${ringC.toFixed(1)}; animation: drawEasy 1.8s ease-out 0.35s both; }
      .ring-med { fill: none; stroke: ${theme.cyan}; stroke-width: 5.5; stroke-linecap: round; stroke-dasharray: ${ringC.toFixed(1)}; animation: drawMed 1.8s ease-out 0.45s both; }
      .ring-hard { fill: none; stroke: ${theme.violet}; stroke-width: 5.5; stroke-linecap: round; stroke-dasharray: ${ringC.toFixed(1)}; animation: drawHard 1.8s ease-out 0.55s both; }

      .count-reel-a { animation: countRise 1.4s cubic-bezier(0.22, 1, 0.36, 1) 0.35s both; }
      .count-reel-b { animation: countRise 1.5s cubic-bezier(0.22, 1, 0.36, 1) 0.45s both; }
      .count-reel-c { animation: countRise 1.6s cubic-bezier(0.22, 1, 0.36, 1) 0.55s both; }
      .count-reel-d { animation: countRise 1.7s cubic-bezier(0.22, 1, 0.36, 1) 0.65s both; }
      .spark-line { stroke-dasharray: 220; animation: drawSpark 2s ease-out 0.35s both; }

      /* Start visible at 0% so static previews render cleanly, then dip into diagonal wave */
      @keyframes cellIn {
        0% { opacity: 1; transform: scale(1); }
        12% { opacity: 0.15; transform: scale(0.55); }
        100% { opacity: 1; transform: scale(1); }
      }
      @keyframes shimmer {
        0%, 15% { transform: translateX(-240px); }
        48%, 100% { transform: translateX(980px); }
      }
      @keyframes hotPulse {
        0%, 100% { opacity: 0.28; }
        50% { opacity: 0.92; }
      }
      @keyframes todayPulse {
        0%, 100% { opacity: 0.45; }
        50% { opacity: 1; }
      }
      @keyframes dotPulse {
        0%, 100% { opacity: 0.55; }
        50% { opacity: 1; }
      }
      @keyframes flameFlicker {
        0%, 100% { transform: scaleY(1) scaleX(1); opacity: 0.9; }
        35% { transform: scaleY(1.09) scaleX(0.96); opacity: 1; }
        70% { transform: scaleY(0.95) scaleX(1.04); opacity: 0.85; }
      }
      @keyframes drawEasy {
        0% { stroke-dashoffset: ${easyOffset}; }
        8% { stroke-dashoffset: ${ringC.toFixed(1)}; }
        100% { stroke-dashoffset: ${easyOffset}; }
      }
      @keyframes drawMed {
        0% { stroke-dashoffset: ${medOffset}; }
        8% { stroke-dashoffset: ${ringC.toFixed(1)}; }
        100% { stroke-dashoffset: ${medOffset}; }
      }
      @keyframes drawHard {
        0% { stroke-dashoffset: ${hardOffset}; }
        8% { stroke-dashoffset: ${ringC.toFixed(1)}; }
        100% { stroke-dashoffset: ${hardOffset}; }
      }
      @keyframes countRise {
        0% { transform: translateY(0px); }
        8% { transform: translateY(-88px); }
        100% { transform: translateY(0px); }
      }
      @keyframes drawSpark {
        0% { stroke-dashoffset: 0; }
        8% { stroke-dashoffset: 220; }
        100% { stroke-dashoffset: 0; }
      }

      @media (prefers-reduced-motion: reduce) {
        .cell, .shimmer-sweep, .hot-halo, .today-ring, .status-dot,
        .flame, .ring-easy, .ring-med, .ring-hard,
        .count-reel-a, .count-reel-b, .count-reel-c, .count-reel-d, .spark-line {
          animation: none !important;
        }
        .cell { opacity: 1 !important; transform: scale(1) !important; }
        .count-reel-a, .count-reel-b, .count-reel-c, .count-reel-d { transform: translateY(0px) !important; }
        .shimmer-sweep { opacity: 0 !important; }
      }
    </style>
  </defs>

  <!-- Card Shell & Rotating Gradient Border -->
  <rect width="${width}" height="${height}" rx="20" fill="url(#bg-${theme.mode})"/>
  <rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="19" fill="none" stroke="url(#borderFlow-${theme.mode})" stroke-width="2" stroke-opacity="0.72"/>

  <!-- Header -->
  <circle cx="36" cy="42" r="5" fill="${theme.mint}" class="status-dot"/>
  <text x="52" y="49" class="handle">leetcode.com/u/${escapeXml(stats.username)}</text>
  <text x="52" y="74" class="summary">${headerSubtitleText}</text>

  <!-- Streak Flame + Current Streak -->
  ${streakCard}
  ${sampleBadge}
  ${contestBlock}

  <!-- Stat Cards Row (8px rhythm) -->
  <g>
    <!-- Total Solved -->
    <rect x="24" y="104" width="216" height="84" rx="14" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>
    <text x="44" y="128" class="meta-label">TOTAL SOLVED</text>
    ${countAll.groupMarkup}
    <text x="222" y="166" text-anchor="end" class="stat-note">${stats.totalActiveDays} active</text>

    <!-- Easy Ring -->
    <rect x="256" y="104" width="216" height="84" rx="14" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>
    <g transform="translate(288 146) rotate(-90)">
      <circle r="${ringR}" class="ring-track"/>
      <circle r="${ringR}" stroke-dashoffset="${easyOffset}" class="ring-easy"/>
    </g>
    <text x="288" y="150" text-anchor="middle" class="ring-pct">${Math.round(easyFrac * 100)}%</text>
    <text x="320" y="128" class="meta-label">EASY</text>
    ${countEasy.groupMarkup}
    <text x="454" y="162" text-anchor="end" class="stat-note">solved</text>

    <!-- Medium Ring -->
    <rect x="488" y="104" width="216" height="84" rx="14" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>
    <g transform="translate(520 146) rotate(-90)">
      <circle r="${ringR}" class="ring-track"/>
      <circle r="${ringR}" stroke-dashoffset="${medOffset}" class="ring-med"/>
    </g>
    <text x="520" y="150" text-anchor="middle" class="ring-pct">${Math.round(medFrac * 100)}%</text>
    <text x="552" y="128" class="meta-label">MEDIUM</text>
    ${countMed.groupMarkup}
    <text x="686" y="162" text-anchor="end" class="stat-note">solved</text>

    <!-- Hard Ring -->
    <rect x="720" y="104" width="216" height="84" rx="14" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>
    <g transform="translate(752 146) rotate(-90)">
      <circle r="${ringR}" class="ring-track"/>
      <circle r="${ringR}" stroke-dashoffset="${hardOffset}" class="ring-hard"/>
    </g>
    <text x="752" y="150" text-anchor="middle" class="ring-pct">${Math.round(hardFrac * 100)}%</text>
    <text x="784" y="128" class="meta-label">HARD</text>
    ${countHard.groupMarkup}
    <text x="918" y="162" text-anchor="end" class="stat-note">solved</text>
  </g>

  <!-- Activity Grid Container -->
  <rect x="24" y="204" width="912" height="196" rx="16" fill="${theme.cardBg}" stroke="${theme.cardStroke}" stroke-width="1.2"/>

  <!-- Month & Weekday Labels -->
  ${monthTexts}
  <text x="38" y="${gridOriginY + 1 * pitchY + 10}" class="axis-label">Mon</text>
  <text x="38" y="${gridOriginY + 3 * pitchY + 10}" class="axis-label">Wed</text>
  <text x="38" y="${gridOriginY + 5 * pitchY + 10}" class="axis-label">Fri</text>

  <!-- Heatmap Cells -->
  <g>
    ${cellElements.join("\n    ")}
    ${hotOverlays.join("\n    ")}
    ${todayOverlay}
  </g>

  <!-- Idle Shimmer Sweep -->
  <g clip-path="url(#gridClip-${theme.mode})">
    <rect x="0" y="${gridOriginY - 8}" width="180" height="${7 * pitchY + 16}" fill="url(#shimmerGrad-${theme.mode})" transform="skewX(-18)" class="shimmer-sweep"/>
  </g>

  <!-- Footer Metadata & Legend -->
  <text x="40" y="382" class="axis-label">${stats.isSample ? "Sample preview · Updated via GitHub Actions" : `Updated ${stats.updatedDate} UTC`}</text>
  <g transform="translate(564 371)">
    <rect x="0" y="0" width="12" height="12" rx="3" fill="none" stroke="${theme.hotHaloStroke}" stroke-width="1.4"/>
    <text x="18" y="10" class="axis-label">Top 10%</text>
    <rect x="82" y="0" width="12" height="12" rx="3" fill="none" stroke="${theme.todayStroke}" stroke-width="1.6"/>
    <text x="100" y="10" class="axis-label">Today</text>
    <text x="164" y="10" class="axis-label">Less</text>
    <rect x="198" y="0" width="12" height="12" rx="2.4" fill="${theme.levels[0]}" stroke="${theme.cellEmptyStroke}" stroke-width="0.8"/>
    <rect x="214" y="0" width="12" height="12" rx="2.4" fill="${theme.levels[1]}"/>
    <rect x="230" y="0" width="12" height="12" rx="2.4" fill="${theme.levels[2]}"/>
    <rect x="246" y="0" width="12" height="12" rx="2.4" fill="${theme.levels[3]}"/>
    <rect x="262" y="0" width="12" height="12" rx="2.4" fill="${theme.levels[4]}"/>
    <text x="282" y="10" class="axis-label">More</text>
  </g>
</svg>
`;
}

/**
 * Generates dark & light SVGs and writes them atomically only when non-empty.
 */
async function main() {
  const isSample = process.argv.includes("--sample");
  const prefix = isSample ? "leetcode-grid-sample" : "leetcode-grid";

  const stats = isSample
    ? buildSampleData(USERNAME)
    : await fetchLiveProfileData(USERNAME);

  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const themeKey of ["dark", "light"]) {
    const svg = renderSvg(stats, THEMES[themeKey]);
    const byteSize = Buffer.byteLength(svg, "utf8");
    if (!svg.includes("<svg") || byteSize === 0) {
      throw new Error(`Refusing to write empty SVG for theme "${themeKey}".`);
    }
    if (byteSize >= 200 * 1024) {
      throw new Error(`SVG for "${themeKey}" exceeds 200 KB (${byteSize} bytes).`);
    }
    const targetPath = path.join(OUT_DIR, `${prefix}-${themeKey}.svg`);
    fs.writeFileSync(targetPath, svg, "utf8");
    console.log(`Wrote ${path.relative(process.cwd(), targetPath)} (${byteSize} B)`);
  }
}

main().catch((err) => {
  console.error(`[generate-leetcode-grid] ERROR: ${err.message}`);
  process.exit(1);
});
