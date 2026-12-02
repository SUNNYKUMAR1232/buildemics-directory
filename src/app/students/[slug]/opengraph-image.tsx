import { ImageResponse } from "next/og";
import { getPublicProfileBySlug } from "@/lib/aeo";
import type { PublicStudentProfile } from "@/types/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const alt = "Buildemics Student Profile";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

interface OpenGraphImageProps {
  params: Promise<{ slug: string }>;
}

function truncateText(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLength) {
    return clean;
  }
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`;
}

function renderFallbackImage(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F1F5F6",
          padding: "56px",
          fontFamily: "Inter, system-ui, sans-serif",
          color: "#252829",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "12px",
            borderRadius: "999px",
            background: "linear-gradient(90deg, #BA8CEE 0%, #5C1FD0 55%, #2F1AA3 100%)",
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            backgroundColor: "#FFFFFF",
            border: "2px solid #E3DFF5",
            borderRadius: "28px",
            padding: "52px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: "24px",
              fontSize: "24px",
              fontWeight: 700,
              color: "#5C1FD0",
            }}
          >
            Buildemics Student Directory
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "52px",
              fontWeight: 800,
              lineHeight: 1.15,
              color: "#252829",
            }}
          >
            Student Researchers &amp; Builders
          </div>
          <div
            style={{
              display: "flex",
              marginTop: "20px",
              fontSize: "26px",
              color: "#4B5254",
            }}
          >
            Discover mentored research projects, academic interests, and technical portfolios.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "20px",
            fontWeight: 600,
            color: "#2F1AA3",
          }}
        >
          <span>Buildemics Public Directory</span>
          <span>buildemics.org</span>
        </div>
      </div>
    ),
    { ...size }
  );
}

function renderProfileImage(profile: PublicStudentProfile): ImageResponse {
  const headline = truncateText(
    profile.headline || profile.bio || "Buildemics Student Portfolio",
    130
  );
  const topSkills = profile.skills.slice(0, 5);
  const subtitleParts = [profile.school, profile.grade].filter(
    (item): item is string => Boolean(item && item.trim())
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#F1F5F6",
          padding: "44px 52px",
          fontFamily: "Inter, system-ui, sans-serif",
          color: "#252829",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            backgroundColor: "#FFFFFF",
            borderRadius: "28px",
            border: "2px solid #E3DFF5",
            overflow: "hidden",
          }}
        >
          {/* Top Brand Accent Bar */}
          <div
            style={{
              display: "flex",
              width: "100%",
              height: "14px",
              background: "linear-gradient(90deg, #BA8CEE 0%, #5C1FD0 50%, #2F1AA3 100%)",
            }}
          />

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flexGrow: 1,
              padding: "40px 52px 44px 52px",
            }}
          >
            {/* Header Row */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <div style={{ display: "flex", alignItems: "center" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    background: "linear-gradient(135deg, #5C1FD0 0%, #2F1AA3 100%)",
                    color: "#FFFFFF",
                    fontSize: "22px",
                    fontWeight: 800,
                    marginRight: "14px",
                  }}
                >
                  B
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "22px",
                    fontWeight: 700,
                    color: "#2F1AA3",
                  }}
                >
                  Buildemics Student Directory
                </div>
              </div>

              {profile.isFeaturedResearcher && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    backgroundColor: "#F4F2FF",
                    border: "2px solid #BA8CEE",
                    borderRadius: "999px",
                    padding: "10px 22px",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#5C1FD0",
                  }}
                >
                  Buildemics Researcher
                </div>
              )}
            </div>

            {/* Student Name & Headline */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: "58px",
                  fontWeight: 800,
                  lineHeight: 1.1,
                  letterSpacing: "-0.02em",
                  color: "#252829",
                }}
              >
                {truncateText(profile.name, 48)}
              </div>

              <div
                style={{
                  display: "flex",
                  marginTop: "18px",
                  fontSize: "28px",
                  fontWeight: 500,
                  lineHeight: 1.35,
                  color: "#43484A",
                }}
              >
                {headline}
              </div>

              {subtitleParts.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    marginTop: "16px",
                    fontSize: "21px",
                    fontWeight: 600,
                    color: "#5C1FD0",
                  }}
                >
                  {subtitleParts.join("  •  ")}
                </div>
              )}
            </div>

            {/* Bottom Skills & Footer */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                paddingTop: "20px",
                borderTop: "2px solid #F1F5F6",
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap" }}>
                {topSkills.length > 0 ? (
                  topSkills.map((skill) => (
                    <div
                      key={skill}
                      style={{
                        display: "flex",
                        backgroundColor: "#F4F2FF",
                        border: "1px solid #DDD5FA",
                        borderRadius: "12px",
                        padding: "8px 18px",
                        fontSize: "19px",
                        fontWeight: 600,
                        color: "#2F1AA3",
                        marginRight: "10px",
                      }}
                    >
                      {truncateText(skill, 24)}
                    </div>
                  ))
                ) : (
                  <div
                    style={{
                      display: "flex",
                      fontSize: "20px",
                      fontWeight: 600,
                      color: "#5C1FD0",
                    }}
                  >
                    Verified Student Portfolio
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#6B7280",
                }}
              >
                /students/{truncateText(profile.slug, 26)}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}

/**
 * Generates a dynamic Buildemics-branded Open Graph PNG card for a public student profile.
 */
export default async function Image({
  params,
}: OpenGraphImageProps): Promise<ImageResponse> {
  try {
    const { slug } = await params;
    const profile = await getPublicProfileBySlug(slug);
    if (!profile) {
      return renderFallbackImage();
    }
    return renderProfileImage(profile);
  } catch {
    return renderFallbackImage();
  }
}
