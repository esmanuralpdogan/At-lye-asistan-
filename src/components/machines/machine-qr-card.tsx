"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { regenerateMachineQrTokenAction } from "@/server/actions/machines";

type MachineQrCardProps = {
  machineId: string;
  machineName: string;
  machineCode: string;
  qrPath: string;
  qrUrl: string;
  qrSvgDataUrl: string;
  qrVersionTag: string;
  isAdmin: boolean;
};

export function MachineQrCard({
  machineId,
  machineName,
  machineCode,
  qrPath,
  qrUrl,
  qrSvgDataUrl,
  qrVersionTag,
  isAdmin,
}: MachineQrCardProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [pendingRotate, startRotateTransition] = useTransition();

  const pngDownloadHref = `/api/machines/${encodeURIComponent(machineId)}/qr?format=png&size=1024&download=1&v=${encodeURIComponent(qrVersionTag)}`;
  const svgDownloadHref = `/api/machines/${encodeURIComponent(machineId)}/qr?format=svg&size=512&download=1&v=${encodeURIComponent(qrVersionTag)}`;
  const printHref = `/panel/makineler/qr-etiketler?makine=${encodeURIComponent(machineId)}`;

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopied(true);
      toast.success("QR bağlantısı panoya kopyalandı.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Bağlantı kopyalanamadı. Tarayıcı iznini kontrol edin.");
    }
  }

  function handleRotateQrToken() {
    startRotateTransition(async () => {
      try {
        const result = await regenerateMachineQrTokenAction(machineId);
        if (result.status === "success") {
          toast.success(result.message);
          setRotateOpen(false);
          router.refresh();
        } else {
          toast.error(result.message);
        }
      } catch {
        toast.error("Bağlantı kurulamadı. Lütfen internetinizi kontrol edip tekrar deneyin.");
      }
    });
  }

  return (
    <Card>
      <CardHeader className="border-b border-border">
        <div className="flex items-center gap-2 text-primary">
          <QrCode aria-hidden="true" className="size-5" />
          <CardTitle>QR Etiket ve Hızlı Erişim</CardTitle>
        </div>
        <CardDescription>
          Makineye yapıştırılan bu QR kod okutulduğunda doğrudan hızlı arıza bildirim sayfası açılır.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {/* Beyaz yüksek kontrastlı QR kutusu — koyu temada bile telefonla rahat okutulur */}
        <div className="flex flex-col items-center rounded-xl border border-paper-border bg-paper p-4 text-center shadow-xs">
          <Image
            src={qrSvgDataUrl}
            alt={`${machineName} (${machineCode}) makinesi için QR kod`}
            width={220}
            height={220}
            unoptimized
            className="size-52 rounded-md sm:size-56"
          />
          <p className="mt-2 font-mono text-xs font-semibold tracking-wider text-paper-ink">
            {machineCode}
          </p>
          <p className="mt-0.5 text-xs text-paper-ink-muted">
            Arıza bildirmek için telefon kamerasıyla okutun
          </p>
        </div>

        {/* Ana Baskı ve Test Aksiyonları */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button asChild size="lg" className="w-full">
            <Link href={printHref}>
              <Printer aria-hidden="true" className="size-4" />
              <span>Etiketi Yazdır (A4)</span>
            </Link>
          </Button>

          <Button asChild variant="secondary" size="lg" className="w-full">
            <Link href={qrPath}>
              <ExternalLink aria-hidden="true" className="size-4" />
              <span>QR Sayfasını Aç</span>
            </Link>
          </Button>
        </div>

        {/* İndirme ve Kopyalama */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button asChild variant="outline" size="sm" className="w-full">
            <a href={pngDownloadHref} download={`qr-${machineCode}.png`}>
              <Download aria-hidden="true" className="size-4" />
              <span>PNG İndir</span>
            </a>
          </Button>

          <Button asChild variant="outline" size="sm" className="w-full">
            <a href={svgDownloadHref} download={`qr-${machineCode}.svg`}>
              <Download aria-hidden="true" className="size-4" />
              <span>SVG İndir</span>
            </a>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyUrl}
            className="w-full"
          >
            {copied ? (
              <>
                <Check aria-hidden="true" className="size-4 text-status-success" />
                <span>Kopyalandı</span>
              </>
            ) : (
              <>
                <Copy aria-hidden="true" className="size-4" />
                <span>Bağlantı</span>
              </>
            )}
          </Button>
        </div>

        {/* Yalnızca Yönetici: Token Rotasyonu */}
        {isAdmin ? (
          <div className="border-t border-border pt-3">
            <Dialog open={rotateOpen} onOpenChange={setRotateOpen}>
              <DialogTrigger asChild>
                <Button type="button" variant="ghost" size="sm" className="w-full text-foreground-muted">
                  <RefreshCw aria-hidden="true" className="size-4" />
                  <span>QR Kodunu Yenile (Eski Etiketi İptal Et)</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>QR kodunu yenilemek istiyor musunuz?</DialogTitle>
                  <DialogDescription>
                    <strong>
                      {machineName} ({machineCode})
                    </strong>{" "}
                    için yeni ve benzersiz bir QR kodu üretilecektir. Makineye daha önce
                    yapıştırılmış eski QR etiketleri artık çalışmaz; yeni etiketi yazdırıp
                    değiştirmeniz gerekir.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRotateOpen(false)}
                    disabled={pendingRotate}
                  >
                    Vazgeç
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={handleRotateQrToken}
                    disabled={pendingRotate}
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={pendingRotate ? "size-4 animate-spin" : "size-4"}
                    />
                    <span>{pendingRotate ? "Yenileniyor..." : "Evet, QR Kodunu Yenile"}</span>
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
