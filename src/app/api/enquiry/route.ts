// Enquiry form endpoint (replaces the plan's Cloudflare Pages Function: hosting is Vercel).
// POST only. All behaviour lives in src/lib/enquiry-server.ts.
import { handleEnquiry, methodNotAllowed, type EnquiryEnv } from '@/lib/enquiry-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  return handleEnquiry(request, { env: process.env as EnquiryEnv });
}

export const GET = methodNotAllowed;
export const HEAD = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
