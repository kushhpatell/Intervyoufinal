import React from 'react';
import { Button } from '@/components/ui/button';
import { UserCircle, Settings, BarChart3, LogOut, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import AuthDialog from './AuthDialog';
import IntervYouLogo from './IntervYouLogo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface HeaderProps {
  onNavigate?: (section: string) => void;
  currentSection?: string;
}

const Header = ({ onNavigate, currentSection = 'home' }: HeaderProps) => {
  const { user, isAuthenticated, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div 
            onClick={() => onNavigate?.('home')}
            className="cursor-pointer group"
          >
            <IntervYouLogo 
              size="md" 
              className="group-hover:opacity-80 transition-opacity duration-300" 
            />
          </div>

          {/* Navigation */}
          <nav className="hidden md:flex items-center gap-8">
            <button 
              onClick={() => onNavigate?.('home')}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                currentSection === 'home' ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              Home
            </button>
            <button 
              onClick={() => onNavigate?.('practice')}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                currentSection === 'practice' ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              Practice
            </button>
            <button 
              onClick={() => onNavigate?.('analytics')}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                currentSection === 'analytics' ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              Analytics
            </button>
            <button 
              onClick={() => onNavigate?.('history')}
              className={`text-sm font-medium transition-colors hover:text-primary ${
                currentSection === 'history' ? 'text-primary' : 'text-muted-foreground'
              }`}
            >
              History
            </button>
          </nav>

          {/* User Actions */}
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => onNavigate?.('analytics')} aria-label="Open analytics">
              <BarChart3 className="h-4 w-4" />
            </Button>
            
            {isAuthenticated ? (
              // Compact profile card for authenticated users
              <div className="flex items-center gap-3 bg-secondary/10 border border-border rounded-md px-3 py-1">
                <div className="flex items-center gap-3">
                  <User className="h-5 w-5 text-muted-foreground" />
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-medium">{user?.username}</span>
                    <span className="text-xs text-muted-foreground">{user?.email}</span>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={logout} className="ml-2">
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <AuthDialog 
                  trigger={
                    <Button variant="outline" size="sm" className="gap-2">
                      <UserCircle className="h-4 w-4" />
                      Login
                    </Button>
                  }
                />
                <AuthDialog 
                  trigger={
                    <Button variant="hero" size="sm">
                      Get Started
                    </Button>
                  }
                  defaultTab="register"
                />
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;