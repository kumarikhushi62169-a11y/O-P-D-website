const testUrls = [
  { name: "Production Render", url: "https://o-p-d-website-1.onrender.com/api/health" },
  { name: "Local Development", url: "http://127.0.0.1:4100/api/health" },
];

async function checkService({ name, url }) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const body = await response.json().catch(() => null);
    return {
      name,
      url,
      ok: response.ok,
      statusCode: response.status,
      response: body,
    };
  } catch (error) {
    return {
      name,
      url,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function main() {
  console.log("Checking OPD Care backend connectivity...\n");

  const results = await Promise.all(testUrls.map(checkService));
  for (const result of results) {
    console.log(`${result.name}: ${result.ok ? "ONLINE" : "UNAVAILABLE"}`);
    console.log(`  URL: ${result.url}`);
    if (result.statusCode) console.log(`  HTTP status: ${result.statusCode}`);
    if (result.response) console.log(`  Response: ${JSON.stringify(result.response)}`);
    if (result.error) console.log(`  Error: ${result.error}`);
  }

  if (results.some((result) => !result.ok)) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Backend connectivity check failed:", error);
  process.exitCode = 1;
});
