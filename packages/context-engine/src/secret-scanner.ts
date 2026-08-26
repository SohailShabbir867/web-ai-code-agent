export class SecretScanner {
  private static sensitiveFilePatterns = [
    /\.env($|\..+)/i,
    /id_rsa/i,
    /id_ed25519/i,
    /\.pem$/i,
    /\.key$/i,
    /\.pfx$/i,
    /\.pkcs12$/i,
    /credentials\.json$/i,
    /service-account.*\.json$/i,
    /secrets?\.(json|ya?ml|env)/i,
    /\.npmrc$/i,
    /\.dockercfg$/i,
  ];

  private static secretRegexes = [
    /AKIA[0-9A-Z]{16,}/g, // AWS Access Key (16+ so the whole contiguous credential is redacted, not just the first 16 chars)
    /ghp_[0-9a-zA-Z]{36,}/g, // GitHub Personal Access Token
    /github_pat_[0-9a-zA-Z_]{82,}/g, // GitHub Fine-grained PAT
    /AIza[0-9A-Za-z-_]{35,}/g, // Google API Key
    /sk-[a-zA-Z0-9]{32,}/g, // OpenAI Secret Key
    /sk_live_[0-9a-zA-Z]{24,}/g, // Stripe Live Key
    /xox[baprs]-[0-9a-zA-Z-]{10,}/g, // Slack Token
    /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/g, // Private Key
    /Bearer\s+[a-zA-Z0-9\-_.]+/gi, // Bearer Auth Tokens
  ];

  isSensitiveFilePath(filePath: string): boolean {
    const filename = filePath.split(/[/\\]/).pop() || filePath;
    return SecretScanner.sensitiveFilePatterns.some((pattern) => pattern.test(filename));
  }

  redactSecrets(text: string): { sanitized: string; foundSecretsCount: number } {
    let sanitized = text;
    let foundSecretsCount = 0;
    for (const regex of SecretScanner.secretRegexes) {
      // Reset lastIndex — static /g regexes retain state between calls,
      // causing intermittent missed matches on repeated invocations.
      regex.lastIndex = 0;
      sanitized = sanitized.replace(regex, (match) => {
        foundSecretsCount++;
        // Bearer tokens include the "Bearer " keyword in the match itself; strip it before
        // building the preview so the keyword isn't duplicated (was: "Bearer [REDACTED_SECRET_Bear...]").
        const isBearer = /^Bearer\s+/i.test(match);
        const tokenPart = isBearer ? match.replace(/^Bearer\s+/i, '') : match;
        const prefix = isBearer ? 'Bearer ' : '';
        return `${prefix}[REDACTED_SECRET_${tokenPart.substring(0, 4)}...]`;
      });
    }
    return { sanitized, foundSecretsCount };
  }
}
