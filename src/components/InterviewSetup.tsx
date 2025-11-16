import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Clock, Brain, Users, Code, MessageSquare, ArrowLeft, Play } from 'lucide-react';

interface InterviewSetupProps {
  onStartInterview: (config: InterviewConfig) => void;
  onBack: () => void;
}

interface InterviewConfig {
  type: string;
  role: string;
  experience: string;
  duration: string;
  focus: string[];
  questionCount?: number;
}

const InterviewSetup = ({ onStartInterview, onBack }: InterviewSetupProps) => {
  const [config, setConfig] = useState<InterviewConfig>({
    type: '',
    role: '',
    experience: '',
    duration: '',
  focus: [],
  questionCount: 15
  });

  const interviewTypes = [
    { id: 'technical', name: 'Technical', icon: Code, description: 'Coding & system design' },
    { id: 'hr', name: 'HR', icon: MessageSquare, description: 'Behavioral & situational questions' },
    { id: 'leadership', name: 'Leadership', icon: Users, description: 'Management situations' },
    { id: 'upsc', name: 'UPSC', icon: Brain, description: 'Civil services interview preparation' }
  ];

  const roles = [
    'Software Engineer', 'Product Manager', 'Data Scientist', 'Designer',
  'Marketing Manager', 'Sales Representative', 'Consultant', 'Analyst',
  'Machine Learning Engineer', 'ML Researcher', 'Data Engineer', 'AI Engineer',
  'UPSC'
  ];

  const experienceLevels = [
    { id: 'entry', name: 'Entry Level', description: '0-2 years' },
    { id: 'mid', name: 'Mid Level', description: '3-5 years' },
    { id: 'senior', name: 'Senior Level', description: '6-10 years' },
    { id: 'executive', name: 'Executive', description: '10+ years' }
  ];

  const durations = [
    { id: '15', name: '15 minutes', description: 'Quick practice' },
    { id: '30', name: '30 minutes', description: 'Standard session' },
    { id: '45', name: '45 minutes', description: 'Comprehensive' },
    { id: '60', name: '60 minutes', description: 'Full interview' }
  ];

  const focusAreas = [
    'Communication', 'Problem Solving', 'Technical Skills', 'Leadership',
    'Teamwork', 'Adaptability', 'Creativity', 'Time Management'
  ];

  const toggleFocus = (focus: string) => {
    setConfig(prev => ({
      ...prev,
      focus: prev.focus.includes(focus) 
        ? prev.focus.filter(f => f !== focus)
        : [...prev.focus, focus]
    }));
  };

  const getQuestionCountForDuration = (duration: string): number => {
    switch (duration) {
      case '15': return Math.floor(Math.random() * 3) + 3; // 3-5 questions
      case '30': return Math.floor(Math.random() * 3) + 5; // 5-7 questions
      case '45': return Math.floor(Math.random() * 4) + 7; // 7-10 questions
      case '60': return 12; // ~12 questions
      default: return 5;
    }
  };

  const handleDurationChange = (duration: string) => {
    const questionCount = getQuestionCountForDuration(duration);
    setConfig(prev => ({ ...prev, duration, questionCount }));
  };

  const isConfigComplete = config.type && config.role && config.experience && config.duration;

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Customize Your Interview</h1>
            <p className="text-muted-foreground">Tailor the AI interview to match your needs</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Configuration Tabs - Better spaced */}
          <div className="lg:col-span-2 space-y-6">
            {/* Top Row - Interview Type and Duration (larger) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Interview Type */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Brain className="h-4 w-4" />
                    Interview Type
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-2 gap-3">
                    {interviewTypes.map((type) => {
                      const Icon = type.icon;
                      return (
                        <div
                          key={type.id}
                          onClick={() => setConfig(prev => ({ ...prev, type: type.id }))}
                          className={`p-4 rounded-lg border cursor-pointer transition-all hover:shadow-elevation ${
                            config.type === type.id 
                              ? 'border-primary bg-primary/5 shadow-primary' 
                              : 'border-border hover:border-primary/50'
                          }`}
                        >
                          <Icon className={`h-5 w-5 mb-2 ${config.type === type.id ? 'text-primary' : 'text-muted-foreground'}`} />
                          <div className="font-medium">{type.name}</div>
                          <div className="text-xs text-muted-foreground mt-1">{type.description}</div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Duration */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4" />
                    Interview Duration
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="grid grid-cols-2 gap-3">
                    {durations.map((duration) => {
                      const questionCount = getQuestionCountForDuration(duration.id);
                      return (
                        <div
                          key={duration.id}
                          onClick={() => handleDurationChange(duration.id)}
                          className={`p-4 rounded-lg border cursor-pointer transition-all hover:shadow-elevation ${
                            config.duration === duration.id 
                              ? 'border-primary bg-primary/5' 
                              : 'border-border hover:border-primary/50'
                          }`}
                        >
                          <div className="font-medium">{duration.name}</div>
                          <div className="text-xs text-muted-foreground mt-1">{duration.description}</div>
                          <div className="text-xs text-primary font-medium mt-2">
                            {duration.id === '15' ? '3-5' : 
                             duration.id === '30' ? '5-7' : 
                             duration.id === '45' ? '7-10' : 
                             duration.id === '60' ? '~12' : questionCount} questions
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Second Row - Role and Experience */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Role */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Role</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <Select value={config.role} onValueChange={(value) => setConfig(prev => ({ ...prev, role: value, type: value === 'UPSC' ? 'upsc' : prev.type }))}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem key={role} value={role}>{role}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              {/* Experience */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Experience Level</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <Select value={config.experience} onValueChange={(value) => setConfig(prev => ({ ...prev, experience: value }))}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      {experienceLevels.map((level) => (
                        <SelectItem key={level.id} value={level.id}>
                          {level.name} - {level.description}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            </div>

            {/* Focus Areas */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Focus Areas (Optional)</CardTitle>
                <CardDescription className="text-xs">Select skills you want to emphasize</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="flex flex-wrap gap-2">
                  {focusAreas.map((focus) => (
                    <Badge
                      key={focus}
                      variant={config.focus.includes(focus) ? "default" : "secondary"}
                      className="cursor-pointer hover:shadow-elevation transition-all text-xs"
                      onClick={() => toggleFocus(focus)}
                    >
                      {focus}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Preview & Start Button */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="sticky top-6">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Start Interview</CardTitle>
                <CardDescription className="text-xs">Your customized interview setup</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {config.type && (
                  <div className="flex items-center gap-3 p-2 bg-muted rounded-lg">
                    <div className="w-2 h-2 bg-primary rounded-full" />
                    <span className="font-medium text-sm capitalize">{config.type} Interview</span>
                  </div>
                )}
                {config.role && (
                  <div className="flex items-center gap-3 p-2 bg-muted rounded-lg">
                    <div className="w-2 h-2 bg-primary rounded-full" />
                    <span className="text-sm">{config.role} Position</span>
                  </div>
                )}
                {config.experience && (
                  <div className="flex items-center gap-3 p-2 bg-muted rounded-lg">
                    <div className="w-2 h-2 bg-primary rounded-full" />
                    <span className="text-sm capitalize">{config.experience} Level</span>
                  </div>
                )}
                {config.duration && (
                  <div className="flex items-center gap-3 p-2 bg-muted rounded-lg">
                    <div className="w-2 h-2 bg-primary rounded-full" />
                    <span className="text-sm">{config.duration} Minutes</span>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {config.duration === '15' ? '3-5' : 
                       config.duration === '30' ? '5-7' : 
                       config.duration === '45' ? '7-10' : 
                       config.duration === '60' ? '~12' : config.questionCount} questions
                    </span>
                  </div>
                )}
                {config.focus.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-medium">Focus Areas:</div>
                    <div className="flex flex-wrap gap-1">
                      {config.focus.map((focus) => (
                        <Badge key={focus} variant="outline" className="text-xs">
                          {focus}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Start Button */}
            <Button 
              variant="hero" 
              size="lg" 
              className="w-full gap-2"
              disabled={!isConfigComplete}
              onClick={() => isConfigComplete && onStartInterview(config)}
            >
              <Play className="h-5 w-5" />
              Start AI Interview
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InterviewSetup;