// Development only. The emulator and its public test keys never leave loopback.
const S3rver = require("s3rver");
const store = new S3rver({
  address: "127.0.0.1",
  port: 4572,
  silent: true,
  directory: process.env.DEMO_OBJECTS,
  configureBuckets: [{
    name: "hces-rehearsal",
    configs: [`<CORSConfiguration><CORSRule>
      <AllowedOrigin>http://127.0.0.1:3301</AllowedOrigin>
      <AllowedMethod>PUT</AllowedMethod><AllowedMethod>GET</AllowedMethod>
      <AllowedHeader>Content-Type</AllowedHeader><AllowedHeader>If-None-Match</AllowedHeader>
    </CORSRule></CORSConfiguration>`],
  }],
});
store.run().catch(error => {
  console.error(error.message);
  process.exit(1);
});
