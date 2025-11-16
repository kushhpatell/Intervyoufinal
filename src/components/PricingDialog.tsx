import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const PricingDialog = ({ children }: { children?: React.ReactNode }) => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {children || <Button variant="ghost">Pricing</Button>}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pricing</DialogTitle>
        </DialogHeader>

  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Free */}
          <div className="border rounded-lg p-4 text-center">
            <div className="font-semibold">Free</div>
            <div className="text-muted-foreground text-sm">₹0 / month</div>
            <div className="mt-2 text-sm text-muted-foreground space-y-1">
              <div>15 AI-generated practice questions / month</div>
              <div>Basic answer analysis</div>
              <div>Limited session history</div>
            </div>
            <div className="mt-4">
              <Button onClick={() => window.location.reload()}>Get started</Button>
            </div>
          </div>

          {/* Pro */}
          <div className="border rounded-lg p-4 text-center">
            <div className="font-semibold">Pro</div>
            <div className="text-muted-foreground text-sm">₹749 / month</div>
            <div className="mt-2 text-sm text-muted-foreground space-y-1">
              <div>Unlimited AI questions</div>
              <div>Advanced answer analysis & feedback</div>
              <div>Exportable session reports</div>
            </div>
            <div className="mt-4">
              <Button onClick={() => window.alert('Subscribe to Pro: billing flow not implemented yet.')}>Subscribe</Button>
            </div>
          </div>

          {/* Enterprise plan removed as requested */}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PricingDialog;
