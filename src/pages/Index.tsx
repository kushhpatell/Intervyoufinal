import React, { useState } from 'react';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import FeatureShowcase from '@/components/FeatureShowcase';
import InterviewSetup from '@/components/InterviewSetup';
import InterviewSession from '@/components/InterviewSession';
import InterviewResults from '@/components/InterviewResults';
import AnalyticsDashboard from '@/components/AnalyticsDashboard';
import { saveInterviewSession } from '@/lib/sessions';
import SessionHistory from '@/components/SessionHistory';
import ContactDialog from '@/components/ContactDialog';
import AboutDialog from '@/components/AboutDialog';
import PricingDialog from '@/components/PricingDialog';
import { fetchAiQuestions } from '@/lib/ai';


type AppSection = 'home' | 'setup' | 'interview' | 'results' | 'practice' | 'analytics' | 'history';

interface InterviewConfig {
  type: string;
  role: string;
  experience: string;
  duration: string;
  focus: string[];
  questionCount?: number;
  questions?: string[];
}

interface InterviewResults {
  score: number;
  feedback: Array<{
    question: string;
    answer: string;
    score: number;
    feedback: string;
  }>;
  duration: number;
  strengths: string[];
  improvements: string[];
}

const Index = () => {
  const [currentSection, setCurrentSection] = useState<AppSection>('home');
  const [interviewConfig, setInterviewConfig] = useState<InterviewConfig | null>(null);
  const [interviewResults, setInterviewResults] = useState<InterviewResults | null>(null);

  const handleStartInterview = () => {
    setCurrentSection('setup');
  };

  
    
    const handleConfigureInterview = (config: InterviewConfig) => {
          // Immediately set the base config and navigate to the interview so
          // the user lands on the interview page without waiting for AI fetch.
          setInterviewConfig(config);
          setCurrentSection('interview');

          // Fetch AI questions in the background. When they arrive, merge
          // them into the existing config. Any failure is non-blocking.
          const count = config.questionCount || 15;
          fetchAiQuestions({ type: config.type, role: config.role, level: config.experience, count })
            .then((aiQuestions) => {
              setInterviewConfig((prev) => ({ ...(prev || config), questions: aiQuestions }));
            })
            .catch((e: any) => {
              const message = e?.message || (e?.toString && e.toString()) || 'Failed to fetch AI questions';
              try {
                // use the app's toast hook if available
                // eslint-disable-next-line @typescript-eslint/no-var-requires
                const { useToast } = require('../components/ui/use-toast');
                const toast = useToast();
                toast?.toast?.({ title: 'AI questions unavailable', description: message, variant: 'destructive' });
              } catch (_) {
                console.warn('AI question fetch failed:', message);
              }
            });
    };

  const handleEndInterview = async (results: InterviewResults) => {
    setInterviewResults(results);
    setCurrentSection('results');
    try {
      if (interviewConfig) {
        await saveInterviewSession(interviewConfig, results);
      }
    } catch (e) {
      console.error('Failed to save session', e);
    }
  };

  const handleRetakeInterview = () => {
    setInterviewConfig(null);
    setInterviewResults(null);
    setCurrentSection('setup');
  };

  const handleGoHome = () => {
    setInterviewConfig(null);
    setInterviewResults(null);
    setCurrentSection('home');
  };

  const handleNavigation = (section: string) => {
    if (section === 'home') {
      handleGoHome();
    } else {
      setCurrentSection(section as AppSection);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Always visible */}
      <Header 
        onNavigate={handleNavigation} 
        currentSection={currentSection}
      />

      {/* Main Content */}
      <main>
        {currentSection === 'home' && (
          <>
            <HeroSection onStartInterview={handleStartInterview} />
            <FeatureShowcase />
          </>
        )}

        {currentSection === 'setup' && (
          <InterviewSetup 
            onStartInterview={handleConfigureInterview}
            onBack={handleGoHome}
          />
        )}

        {currentSection === 'interview' && interviewConfig && (
          <InterviewSession 
            config={interviewConfig}
            onEndInterview={handleEndInterview}
          />
        )}

        {currentSection === 'results' && interviewResults && (
          <InterviewResults 
            results={interviewResults}
            onRetakeInterview={handleRetakeInterview}
            onGoHome={handleGoHome}
            onNavigate={handleNavigation}
          />
        )}

        {currentSection === 'practice' && (
          <div className="container mx-auto px-4 py-12 text-center">
            <h1 className="text-3xl font-bold mb-4">Practice Center</h1>
            <p className="text-muted-foreground mb-8">Choose your practice mode</p>
            <div className="space-y-4">
              <button 
                onClick={handleStartInterview}
                className="bg-primary text-primary-foreground px-6 py-3 rounded-lg hover:bg-primary-dark transition-colors"
              >
                Start New Interview
              </button>
            </div>
          </div>
        )}

        {currentSection === 'analytics' && (
          <AnalyticsDashboard />
        )}

        {currentSection === 'history' && (
          <SessionHistory />
        )}
      </main>

      {/* Footer - Only on home page */}
      {currentSection === 'home' && (
        <footer className="border-t border-border bg-muted/30 py-12">
          <div className="container mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-5 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-primary rounded-lg flex items-center justify-center">
                    <span className="text-primary-foreground font-bold">I</span>
                  </div>
                  <div>
                    <div className="font-bold">IntervYou</div>
                    <div className="text-sm text-muted-foreground">AI-powered interview preparation platform helping you ace your next job interview.</div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-3">
                <h4 className="font-semibold mb-3">Platform</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>
                    <AboutDialog>
                      <a className="hover:text-foreground transition-colors cursor-pointer">About us</a>
                    </AboutDialog>
                  </li>
                  <li>
                    <PricingDialog>
                      <a className="hover:text-foreground transition-colors cursor-pointer">Pricing</a>
                    </PricingDialog>
                  </li>
                </ul>
              </div>

              <div className="md:col-span-4">
                <h4 className="font-semibold mb-3">Support</h4>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>
                    <ContactDialog>
                      <a className="hover:text-foreground transition-colors cursor-pointer">Help Center</a>
                    </ContactDialog>
                  </li>
                  <li>
                    <ContactDialog>
                      <a className="hover:text-foreground transition-colors cursor-pointer">Contact Us</a>
                    </ContactDialog>
                  </li>
                </ul>
              </div>
            </div>
            
            
          </div>
        </footer>
      )}
    </div>
  );
};

export default Index;
