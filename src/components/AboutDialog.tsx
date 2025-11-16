import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const AboutDialog = ({ children }: { children?: React.ReactNode }) => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {children || <Button variant="ghost">About us</Button>}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>About IntervYou</DialogTitle>
        </DialogHeader>

        <DialogDescription>
          <div className="space-y-4 mt-2 text-sm text-muted-foreground">
            <p>
              At IntervYou, we are redefining the way aspiring professionals prepare for their careers. Our AI-driven mock interview platform is thoughtfully designed to support students, fresh graduates, and job seekers in mastering the art of interviews.
            </p>

            <p>
              We combine the power of artificial intelligence with deep insights into hiring practices to create realistic interview experiences. From intelligent question generation to personalized feedback and performance analytics, IntervYou ensures that every session is a step closer to real success.
            </p>

            <p>
              Our vision is to empower individuals to walk into any interview room with confidence, clarity, and conviction. By identifying strengths, addressing weaknesses, and providing actionable guidance, we go beyond practice—we build confidence, resilience, and career readiness.
            </p>

            <p>
              At IntervYou, we are not just preparing candidates for interviews; we are shaping the professionals of tomorrow.
            </p>
          </div>
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
};

export default AboutDialog;
