import React, { useRef, useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface DemoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DemoDialog: React.FC<DemoDialogProps> = ({ open, onOpenChange }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mutedForAutoplay, setMutedForAutoplay] = useState(false);

  useEffect(() => {
    if (!open && videoRef.current) {
      // pause and reset when dialog closes
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      setMutedForAutoplay(false);
    }
  }, [open]);

  useEffect(() => {
    if (open && videoRef.current) {
      const v = videoRef.current;
      // Try to play with sound first. If blocked by browser autoplay policies, mute and retry.
      const tryPlay = async () => {
        try {
          v.muted = false;
          await v.play();
          setMutedForAutoplay(false);
        } catch (err) {
          try {
            v.muted = true;
            await v.play();
            setMutedForAutoplay(true);
          } catch (err2) {
            // Still couldn't autoplay; leave it paused and show controls for manual start
            setMutedForAutoplay(false);
          }
        }
      };

      tryPlay();
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
  <DialogContent className="!max-w-5xl p-0 max-h-[85vh] overflow-hidden mx-auto my-12">
      <div className="w-full bg-black rounded-lg overflow-hidden flex items-center justify-center">
        {/* single 16:9 wrapper */}
        <div className="relative w-full flex items-center justify-center" style={{ aspectRatio: '16/9' }}>
          <video
              ref={videoRef}
              controls
              playsInline
              autoPlay
              className="w-full h-full object-contain bg-black"
              src="/videos/demo.mp4"
              poster="/placeholder.svg"
              // prevent default context menu (blocks download option in many browsers)
              onContextMenu={(e) => e.preventDefault()}
              // hide download / fullscreen / remote playback controls where supported
              controlsList="nodownload nofullscreen noremoteplayback"
              // disable picture-in-picture where supported
              disablePictureInPicture
            />

          {/* Unmute overlay shown when autoplay required muting */}
          {mutedForAutoplay && (
            <div className="absolute left-4 bottom-4 z-40">
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  if (!videoRef.current) return;
                  videoRef.current.muted = false;
                  try {
                    await videoRef.current.play();
                    setMutedForAutoplay(false);
                  } catch (e) {
                    // ignore
                  }
                }}
              >
                Unmute
              </Button>
            </div>
          )}
        </div>
      </div>
      <DialogFooter className="hidden" />
      </DialogContent>
    </Dialog>
  );
};

export default DemoDialog;
