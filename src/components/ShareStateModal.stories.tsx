import React, { useState } from "react";
import { ShareStateModal } from "./ShareStateModal";
import { Button } from "@/components/ui/button";

export default {
  title: "Components/ShareStateModal",
  component: ShareStateModal,
};

export const SingleAndMultiTargetSelection: React.FC = () => {
  const [open, setOpen] = useState(true);
  return (
    <div className="p-4 space-y-3">
      <Button onClick={() => setOpen(true)}>Open Share Subtitles Modal</Button>
      <ShareStateModal
        open={open}
        onOpenChange={setOpen}
        videoId="L2Ryrr6txwA"
        baseLanguage="en"
        targetLanguages={["he", "it"]}
        favoriteLanguages={["he", "it", "es", "fr"]}
        observedUrl="https://mostuf2556.github.io/subtitle-sync/fixtures/L2Ryrr6txwA/en.json"
      />
    </div>
  );
};
