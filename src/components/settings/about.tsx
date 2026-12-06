import Image from "next/image";
import { Info } from "lucide-react";
import packageJson from "../../../package.json";
import { SettingsSection } from "./primitives";

/**
 * The quiet colophon: what Panna is, which build is running, and where
 * the data lives. The logo is the same file the sidebar uses — never a
 * recoloured or redrawn mark.
 */
export function AboutSection() {
  return (
    <SettingsSection
      title="About Panna"
      description="A calm, creative digital notebook for notes, writing and everyday ideas."
      icon={<Info size={16} strokeWidth={2.25} />}
      footer={
        <>
          <p>
            Everything stays on this device. No account, no tracking, no cloud
            copy.
          </p>
          <p className="mt-1.5 text-[11px] leading-4">
            Panna, powered by{" "}
            <span className="font-semibold text-ink">SDM</span>
          </p>
        </>
      }
    >
      <div className="flex items-center gap-4 px-4 py-5 sm:px-5">
        <Image
          src="/panna.png"
          alt=""
          width={56}
          height={56}
          className="size-14 shrink-0 rounded-2xl"
        />
        <div className="min-w-0">
          <p className="text-base font-bold tracking-tight text-ink">
            Panna
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Version {packageJson.version}
          </p>
        </div>
      </div>
    </SettingsSection>
  );
}
