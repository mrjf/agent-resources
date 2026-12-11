# Publish the demo at agentresources.app

GitHub Actions builds the fictional office from an empty in-memory database and uploads the static site to GitHub Pages. The same build runs at the domain root or under the repository path. The private MCP server runs on the project owner's machine.

1. In [repository Pages settings](https://github.com/mrjf/agent-resources/settings/pages), select **GitHub Actions** as the build source and save `agentresources.app` as the custom domain.
2. Open the `agentresources.app` **zone** in Cloudflare. Check that its status is **Active**. Under **DNS → Records**, create a **CNAME** with name `@`, target `mrjf.github.io`, TTL **Auto**, and proxy status **DNS only**. Cloudflare flattens this record at the apex. If the apex already points to another web host, replace the conflicting web record during the cutover. Preserve unrelated mail and verification records.
3. To serve `www.agentresources.app` as well, add a second **DNS only** CNAME named `www` with the same target. GitHub Pages handles the redirect to the configured apex.
4. In repository Pages settings, wait for the DNS check and certificate issuance, then turn on **Enforce HTTPS**. Check the homepage and a film over HTTPS. DNS changes can take up to 24 hours to propagate.

[GitHub custom domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) · [Cloudflare CNAME flattening](https://developers.cloudflare.com/dns/cname-flattening/)
