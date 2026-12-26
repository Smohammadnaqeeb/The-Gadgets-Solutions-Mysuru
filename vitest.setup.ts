import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// `server-only` throws when imported outside a React Server environment.
vi.mock("server-only", () => ({}));

// Placeholder public env for modules that validate it at import time.
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:54321";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_test_placeholder";
