import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useIntake } from "@/hooks/use-finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowRight, Smartphone, Mail, Shield, User, LogOut } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Welcome() {
  const { user } = useAuth();
  const { data: intakeData } = useIntake();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    if (user?.welcomeCompleted) {
      setLocation(intakeData ? "/" : "/intake");
    }
  }, [user?.welcomeCompleted, intakeData, setLocation]);

  const [salutation, setSalutation] = useState(user?.salutation || "");
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [mobilePhone, setMobilePhone] = useState("");
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [emailOptIn, setEmailOptIn] = useState(false);

  const submitMutation = useMutation({
    mutationFn: async (data: { salutation: string; firstName: string; lastName: string; email: string; mobilePhone: string; smsOptIn: boolean; emailOptIn: boolean }) => {
      const res = await apiRequest("POST", "/api/welcome", data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/auth/user"], data);
      setLocation("/intake");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitMutation.mutate({ salutation, firstName, lastName, email, mobilePhone, smsOptIn, emailOptIn });
  };

  return (
    <div className="min-h-screen bg-background bg-grid-pattern flex flex-col items-center justify-center relative overflow-hidden px-4">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/20 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        <div className="flex justify-end mb-4">
          <a
            href="/api/logout"
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            data-testid="link-welcome-logout"
            onClick={(e) => { e.preventDefault(); fetch("/api/logout", { method: "POST", credentials: "include" }).finally(() => { window.location.href = "/login"; }); }}
          >
            <LogOut size={16} />
            Log out
          </a>
        </div>
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-indigo-500 shadow-lg shadow-primary/30 flex items-center justify-center text-white font-bold text-2xl font-display">
              G
            </div>
          </div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight" data-testid="text-welcome-title">
            Welcome to GlidePathway
          </h1>
          <p className="mt-2 text-muted-foreground">
            Your personalized retirement glidepath starts here.
          </p>
          {user?.firstName && (
            <p className="mt-1 text-sm text-muted-foreground" data-testid="text-welcome-greeting">
              Hi, {user.firstName}! Just a few quick details to get started.
            </p>
          )}
        </div>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="salutation" className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  Salutation
                </Label>
                <Select value={salutation} onValueChange={setSalutation}>
                  <SelectTrigger id="salutation" data-testid="select-salutation">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Mr.">Mr.</SelectItem>
                    <SelectItem value="Mrs.">Mrs.</SelectItem>
                    <SelectItem value="Ms.">Ms.</SelectItem>
                    <SelectItem value="Dr.">Dr.</SelectItem>
                    <SelectItem value="Prof.">Prof.</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    placeholder="John"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    data-testid="input-first-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    placeholder="Doe"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    data-testid="input-last-name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="john@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mobilePhone" className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-muted-foreground" />
                  Mobile Phone Number
                  <span className="text-xs text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="mobilePhone"
                  type="tel"
                  placeholder="(555) 123-4567"
                  value={mobilePhone}
                  onChange={(e) => setMobilePhone(e.target.value)}
                  data-testid="input-mobile-phone"
                />
              </div>

              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-3">
                  <Shield className="w-4 h-4 text-primary flex-shrink-0" />
                  <span className="text-sm font-medium text-foreground">Communication Preferences</span>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="smsOptIn"
                    checked={smsOptIn}
                    onCheckedChange={(checked) => setSmsOptIn(checked === true)}
                    data-testid="checkbox-sms-opt-in"
                  />
                  <Label htmlFor="smsOptIn" className="text-sm text-muted-foreground leading-snug cursor-pointer">
                    I agree to receive SMS updates about my retirement plan and financial insights
                  </Label>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="emailOptIn"
                    checked={emailOptIn}
                    onCheckedChange={(checked) => setEmailOptIn(checked === true)}
                    data-testid="checkbox-email-opt-in"
                  />
                  <Label htmlFor="emailOptIn" className="text-sm text-muted-foreground leading-snug cursor-pointer">
                    I agree to receive email updates with personalized glidepath recommendations
                  </Label>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
                <Mail className="w-3 h-3 flex-shrink-0" />
                <span>You can update these preferences anytime in your profile settings.</span>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={submitMutation.isPending}
                data-testid="button-welcome-submit"
              >
                {submitMutation.isPending ? (
                  <div className="w-5 h-5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                ) : (
                  <>
                    Continue to Setup
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground mt-6">
          GlidePathway never sells your personal information.
        </p>
        <a
          href="/api/logout"
          className="block text-center text-sm text-muted-foreground hover:text-foreground transition-colors mt-4 cursor-pointer"
          data-testid="link-welcome-exit"
          onClick={(e) => { e.preventDefault(); fetch("/api/logout", { method: "POST", credentials: "include" }).finally(() => { window.location.href = "/login"; }); }}
        >
          Exit to home page
        </a>
      </div>
    </div>
  );
}
