import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";

export const dynamic = "force-dynamic";

const SITE_URL = "https://www.thron.site";

async function getPostById(id: string) {
  if (!isDatabaseConfigured) return null;
  try {
    const res = await queryNeon(
      `SELECT id, author_nom, author_grade, author_photo, lignee, content, image_url, video_url, created_at
       FROM togoun_posts
       WHERE id::text = $1
       LIMIT 1`,
      [id]
    );
    return res.rows?.[0] || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostById(id);

  if (!post) {
    return {
      title: "THRON HOUNTO — Communauté Mondiale",
      description: "Découvrez les publications, vidéos et directs sur THRON HOUNTO.",
      openGraph: {
        title: "THRON HOUNTO",
        description: "Communauté Mondiale des Lignées et Temples Thron",
        url: `${SITE_URL}/p/${id}`,
        images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630 }],
      },
    };
  }

  const author = post.author_nom || "THRON HOUNTO";
  const description = (post.content || "Publication partagée sur THRON HOUNTO").slice(0, 200);
  const title = `${author} — THRON HOUNTO`;
  const shareUrl = `${SITE_URL}/p/${post.id}`;

  const hasImage = typeof post.image_url === "string" && post.image_url.startsWith("https://");
  const hasVideo = typeof post.video_url === "string" && post.video_url.startsWith("https://");
  const previewImage = hasImage
    ? post.image_url
    : typeof post.author_photo === "string" && post.author_photo.startsWith("https://")
    ? post.author_photo
    : `${SITE_URL}/opengraph-image`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: shareUrl,
      siteName: "THRON HOUNTO",
      type: hasVideo ? "video.other" : "article",
      images: [
        {
          url: previewImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      ...(hasVideo
        ? {
            videos: [
              {
                url: post.video_url,
                secureUrl: post.video_url,
                type: "video/mp4",
                width: 720,
                height: 1280,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [previewImage],
    },
  };
}

export default async function SharedPostRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = await getPostById(id);

  if (post?.video_url) {
    redirect(`/?tab=tognon&video=${encodeURIComponent(String(post.id))}`);
  }
  redirect(`/?tab=togoun&post=${encodeURIComponent(id)}`);
}
