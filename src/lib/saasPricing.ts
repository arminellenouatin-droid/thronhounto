import { isDatabaseConfigured, queryNeon } from "@/lib/db";

export interface SaasPricingConfig {
  togounkpevi_month: number;
  togounkpevi_year: number;
  togoundaho_month: number;
  togoundaho_year: number;
  assiata_month: number;
  assiata_year: number;
  private_api_fee: number;
  marketplace_commission_pct: number;
  affiliate_commission_pct: number;
  boost_per_1k_day: number;
  nouyin_audio_min: number;
  nouyin_video_min: number;
  nouyin_audio_download: number;
  nouyin_video_download: number;
  consultation_default_fee: number;
  visitor_free_posts_limit: number;
  visitor_month: number;
  visitor_year: number;
  visitor_video_year: number;
  temple_grace_days: number;
}

export const DEFAULT_SAAS_PRICING: SaasPricingConfig = {
  togounkpevi_month: 5000,
  togounkpevi_year: 50000,
  togoundaho_month: 10000,
  togoundaho_year: 80000,
  assiata_month: 20000,
  assiata_year: 150000,
  private_api_fee: 100000,
  marketplace_commission_pct: 8,
  affiliate_commission_pct: 25,
  boost_per_1k_day: 100,
  nouyin_audio_min: 15,
  nouyin_video_min: 35,
  nouyin_audio_download: 1000,
  nouyin_video_download: 2000,
  consultation_default_fee: 10000,
  visitor_free_posts_limit: 100,
  visitor_month: 500,
  visitor_year: 4000,
  visitor_video_year: 10000,
  temple_grace_days: 50,
};

let pricingTableEnsured = false;

export async function ensurePricingTable() {
  if (!isDatabaseConfigured || pricingTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS saas_pricing_config (
        id VARCHAR(32) PRIMARY KEY DEFAULT 'global',
        config JSONB NOT NULL,
        updated_by VARCHAR(100),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    pricingTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensurePricingTable:", err?.message || err);
  }
}

export async function getLiveSaasPricing(): Promise<SaasPricingConfig> {
  if (!isDatabaseConfigured) return DEFAULT_SAAS_PRICING;
  try {
    await ensurePricingTable();
    const res = await queryNeon(`SELECT config FROM saas_pricing_config WHERE id = 'global' LIMIT 1`);
    if (res.rows?.[0]?.config) {
      return { ...DEFAULT_SAAS_PRICING, ...res.rows[0].config };
    }
  } catch {
    // fallback defaults
  }
  return DEFAULT_SAAS_PRICING;
}
