import Link from "next/link";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function FaultNotFound() {
  return (
    <div className="mx-auto max-w-xl py-8">
      <EmptyState
        icon={TriangleAlert}
        title="Arıza kaydı bulunamadı"
        description="Aradığınız arıza bildirimi mevcut değil veya işletmenizin erişim kapsamı dışında."
        action={
          <Button asChild size="lg">
            <Link href="/panel/arizalar">
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>Arıza Bildirimlerine Dön</span>
            </Link>
          </Button>
        }
      />
    </div>
  );
}
