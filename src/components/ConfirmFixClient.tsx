"use client";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { ConfirmFix } from "./ConfirmFix";

export function ConfirmFixClient({ reportId, answered }: { reportId: string; answered: boolean | null }) {
  const router = useRouter();
  return (
    <ConfirmFix reportId={reportId} answered={answered} confirm={async (id, fixed) => {
      const { error } = await createSupabaseBrowserClient().rpc("confirm_fix", { report: id, fixed });
      if (error) throw error;
      router.refresh();
    }} />
  );
}
