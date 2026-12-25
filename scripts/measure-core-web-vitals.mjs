import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const baseUrl = (process.env.PERFORMANCE_BASE_URL || "https://andersonpalafoz.vercel.app").replace(/\/$/, "");
const runsPerRoute = Number.parseInt(process.env.PERFORMANCE_RUNS || "3", 10);
const attemptsPerRun = Number.parseInt(process.env.PERFORMANCE_ATTEMPTS || "3", 10);
const outputDir = process.env.PERFORMANCE_OUTPUT_DIR || "performance-results";
const routes = ["/", "/sobre", "/cursos", "/materiais", "/blog", "/contato", "/depoimentos"];
const thresholds = {
  performanceScoreMinimum: 80,
  lcpMedianMaximumMs: 4000,
  clsMedianMaximum: 0.25,
};

if (!Number.isInteger(runsPerRoute) || runsPerRoute < 3 || runsPerRoute > 5) {
  throw new Error("PERFORMANCE_RUNS deve ser um inteiro entre 3 e 5.");
}
if (!Number.isInteger(attemptsPerRun) || attemptsPerRun < 1 || attemptsPerRun > 5) {
  throw new Error("PERFORMANCE_ATTEMPTS deve ser um inteiro entre 1 e 5.");
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1));
  return sorted[index];
}

function medianOrNull(values, digits = 0) {
  const finite = values.filter((value) => Number.isFinite(value));
  if (!finite.length) return null;
  return Number(percentile(finite, 0.5).toFixed(digits));
}

function runLighthouse(url, route, runNumber) {
  const tempDirectory = mkdtempSync(join(tmpdir(), "lighthouse-"));
  const reportPath = join(tempDirectory, "report.json");
  try {
    execFileSync(
      "pnpm",
      [
        "exec",
        "lighthouse",
        url,
        "--quiet",
        "--output=json",
        `--output-path=${reportPath}`,
        "--only-categories=performance",
        "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
      ],
      { stdio: "inherit", timeout: 180_000 },
    );
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    const score = report.categories?.performance?.score;
    if (!Number.isFinite(score)) {
      throw new Error("Relatório do Lighthouse sem nota de performance.");
    }
    return {
      route,
      run: runNumber,
      url,
      fetchTime: report.fetchTime,
      performanceScore: Math.round(score * 100),
      lcpMs: report.audits?.["largest-contentful-paint"]?.numericValue ?? null,
      cls: report.audits?.["cumulative-layout-shift"]?.numericValue ?? null,
      fcpMs: report.audits?.["first-contentful-paint"]?.numericValue ?? null,
      tbtMs: report.audits?.["total-blocking-time"]?.numericValue ?? null,
      ttfbMs: report.audits?.["server-response-time"]?.numericValue ?? null,
    };
  } finally {
    rmSync(tempDirectory, { recursive: true, force: true });
  }
}

const measurements = [];
const errors = [];

function buildResult() {
  const summaries = routes.map((route) => {
    const rows = measurements.filter((measurement) => measurement.route === route);
    return {
      route,
      runs: rows.length,
      expectedRuns: runsPerRoute,
      performanceScoreMedian: medianOrNull(rows.map((row) => row.performanceScore)),
      lcpMedianMs: medianOrNull(rows.map((row) => row.lcpMs)),
      clsMedian: medianOrNull(rows.map((row) => row.cls), 3),
      fcpMedianMs: medianOrNull(rows.map((row) => row.fcpMs)),
      tbtMedianMs: medianOrNull(rows.map((row) => row.tbtMs)),
      ttfbMedianMs: medianOrNull(rows.map((row) => row.ttfbMs)),
    };
  });

  const failures = summaries.flatMap((summary) => {
    const issues = [];
    if (summary.runs === 0) {
      issues.push("nenhuma medição válida");
    } else {
      if (summary.performanceScoreMedian < thresholds.performanceScoreMinimum) {
        issues.push(`performance ${summary.performanceScoreMedian} < ${thresholds.performanceScoreMinimum}`);
      }
      if (summary.lcpMedianMs === null || summary.lcpMedianMs > thresholds.lcpMedianMaximumMs) {
        issues.push(`LCP ${summary.lcpMedianMs}ms > ${thresholds.lcpMedianMaximumMs}ms`);
      }
      if (summary.clsMedian === null || summary.clsMedian > thresholds.clsMedianMaximum) {
        issues.push(`CLS ${summary.clsMedian} > ${thresholds.clsMedianMaximum}`);
      }
    }
    return issues.length ? [{ route: summary.route, issues }] : [];
  });

  const expectedMeasurements = routes.length * runsPerRoute;
  const complete = measurements.length === expectedMeasurements;
  return {
    generatedAt: new Date().toISOString(),
    baseUrl,
    routes,
    runsPerRoute,
    attemptsPerRun,
    thresholds,
    realUserData: {
      provider: "Vercel Speed Insights",
      dashboard: "Vercel project > Speed Insights",
      note: "Field data is collected independently from these lab measurements; this artifact contains Lighthouse lab data only.",
    },
    summaries,
    measurements,
    errors,
    complete,
    status: failures.length ? "failed" : complete ? "passed" : "partial",
    failures,
  };
}

function writeResult() {
  const result = buildResult();
  writeFileSync(join(outputDir, "core-web-vitals.json"), `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

mkdirSync(outputDir, { recursive: true });
// Relatório existe desde o início: se o processo morrer no meio, o artefato
// parcial (com o que já foi medido e os erros) continua gravado.
writeResult();

for (const route of routes) {
  const url = `${baseUrl}${route}`;
  for (let run = 1; run <= runsPerRoute; run += 1) {
    let lastError = null;
    for (let attempt = 1; attempt <= attemptsPerRun; attempt += 1) {
      try {
        console.log(`Measuring ${route} (${run}/${runsPerRoute}, attempt ${attempt}/${attemptsPerRun})`);
        measurements.push(runLighthouse(url, route, run));
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        console.error(
          `Measurement failed for ${route} run ${run} attempt ${attempt}/${attemptsPerRun}: ${error?.message || error}`,
        );
      }
    }
    if (lastError) {
      errors.push({
        route,
        run,
        url,
        attempts: attemptsPerRun,
        message: String(lastError?.message || lastError),
      });
    }
    writeResult();
  }
}

const result = writeResult();
console.log(
  JSON.stringify(
    { status: result.status, complete: result.complete, summaries: result.summaries, failures: result.failures, errors: result.errors },
    null,
    2,
  ),
);
if (result.failures.length) process.exitCode = 1;
