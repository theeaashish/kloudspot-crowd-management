export interface Site {
  siteId: string;
  name: string;
  timezone: string;
  country: string;
  city: string;
  zones: {
    zoneId: string;
    name: string;
    securityLevel: "high" | "medium" | "low";
  }[];
}
