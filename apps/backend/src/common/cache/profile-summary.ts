/** Explicit allowlist: never persist full profiles, bank data or social tokens. */
export function profileSummary(profile: any) {
  const fields = [
    "id",
    "userId",
    "handle",
    "bio",
    "avatarUrl",
    "logoUrl",
    "companyName",
    "industry",
    "primaryNiche",
    "niches",
    "location",
    "currency",
    "completionPercentage",
    "isOnboardingCompleted",
  ];
  const summary = Object.fromEntries(
    fields
      .filter((field) => profile[field] !== undefined)
      .map((field) => [field, profile[field]]),
  );
  if (profile.user?.name) summary.displayName = profile.user.name;
  return summary;
}
