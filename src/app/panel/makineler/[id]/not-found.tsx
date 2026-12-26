import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Cog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = {
  title: "Makine Bulunamadı",
  description: "Aradığınız makine kaydı bulunamadı veya erişim kapsamınız dışında.",
  robots: { index: false, follow: false },
};

export default function MachineNotFoundPage() {
  return (
    <div className="mx-auto w-full max-w-xl py-8">
      <EmptyState
        icon={Cog}
        title="Makine bulunamadı"
        description="Aradığınız makine kaydı mevcut değil veya işletmenize ait olmayabilir. Makine envanterine dönerek kayıtlı makineleri görüntüleyebilirsiniz."
        action={
          <Button asChild size="lg">
            <Link href="/panel/makineler">
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Makine Envanterine Dön</span>
            </Link>
          </Button>
        }
      />
    </div>
  );
}
