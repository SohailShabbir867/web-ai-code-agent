export class SecretScanner {
  private static sensitiveFilePatterns = [
    /\.env($|\..+)/i,
    /id_rsa/i,
    /\.pem$/i,
    /credentials\.json$/i,
    /service-account.*\.json$/i,
    /secrets?\./i,
  ];

  private static secretRegexes = [
    /AKIA[0-9A-Z]{16}/g, // AWS Access Key
    /ghp_[0-9a-zA-Z]{36}/g, // GitHub Token
    /AIza[0-9A-Za-z-_]{35}/g, // Google API Key
    /sk-[a-zA-Z0-9]{32,}/g, // OpenAI / generic secret
    /Bearer\s+[a-zA-Z0-9\-_.]+/gi,
  ];

  isSensitiveFilePath(filePath: string): boolean {
    const filename = filePath.split(/[/\\]/).pop() || filePath;
    return SecretScanner.sensitiveFilePatterns.some((pattern) => pattern.test(filename));
  }

  redactSecrets(text: string): { sanitized: string; foundSecretsCount: number } {
    let sanitized = text;
    let foundSecretsCount = 0;
    for (const regex of SecretScanner.secretRegexes) {
      sanitized = sanitized.replace(regex, (match) => {
        foundSecretsCount++;
        return `[REDACTED_SECRET_${match.substring(0, 4)}...]`;
      });
    }
    return { sanitized, foundSecretsCount };
  }
}
