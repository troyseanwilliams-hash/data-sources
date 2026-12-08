import { useMemo } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { useAuth } from "@/hooks/use-auth";
import { useIntake } from "@/hooks/use-finance";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Welcome from "./pages/Welcome";
import Intake from "./pages/Intake";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets";
import Debts from "./pages/Debts";
import Subscriptions from "./pages/Subscriptions";
import Insights from "./pages/Insights";
import Goals from "./pages/Goals";
import Profile from "./pages/Profile";
import Portfolio from "./pages/Portfolio";
import Pricing from "./pages/Pricing";
import Signals from "./pages/Signals";
import NotFound from "./pages/not-found";
import { useRouteSeo } from "./lib/useSeo";

function LoadingSpinner() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="w-12 h-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );
}

function ProtectedRoute({ component: Component, requireIntake = true, requireWelcome = true, skipRedirects = false }: { component: any, requireIntake?: boolean, requireWelcome?: boolean, skipRedirects?: boolean }) {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const { data: intakeData, isLoading: intakeLoading } = useIntake();

  const redirectTo = useMemo(() => {
    if (authLoading || intakeLoading || !isAuthenticated || skipRedirects) return null;

    if (requireWelcome && !user?.welcomeCompleted) {
      return "/welcome";
    } else if (requireIntake && !intakeData) {
      return "/intake";
    } else if (!requireIntake && intakeData) {
      return "/";
    }
    return null;
  }, [authLoading, intakeLoading, isAuthenticated, skipRedirects, requireWelcome, requireIntake, user?.welcomeCompleted, intakeData]);

  if (authLoading || (isAuthenticated && intakeLoading)) {
    return <LoadingSpinner />;
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (skipRedirects) {
    return <Component />;
  }

  if (redirectTo) {
    return <Redirect to={redirectTo} />;
  }

  return <Component />;
}

/** Same as ProtectedRoute, but additionally requires user.isAdmin — used for
 * features still being rolled out to admin accounts only (e.g. Signals). */
function AdminRoute({ component: Component }: { component: any }) {
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();

  if (authLoading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Redirect to="/login" />;
  if (!(user as any)?.isAdmin) return <Redirect to="/" />;

  return <Component />;
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();
  const pathname = location.split("?")[0].split("#")[0] || "/";
  useRouteSeo(pathname, isAuthenticated || isLoading);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <Switch>
      <Route path="/">
        {isAuthenticated ? <ProtectedRoute component={Dashboard} /> : <Landing />}
      </Route>

      <Route path="/login">
        {isAuthenticated ? <Redirect to="/" /> : <Login />}
      </Route>

      <Route path="/register">
        {isAuthenticated ? <Redirect to="/" /> : <Register />}
      </Route>

      <Route path="/forgot-password">
        {isAuthenticated ? <Redirect to="/" /> : <ForgotPassword />}
      </Route>

      <Route path="/reset-password">
        <ResetPassword />
      </Route>

      <Route path="/welcome">
        <ProtectedRoute component={Welcome} skipRedirects />
      </Route>

      <Route path="/intake">
        <ProtectedRoute component={Intake} requireIntake={false} />
      </Route>

      <Route path="/assets">
        <ProtectedRoute component={Assets} />
      </Route>
      <Route path="/debts">
        <ProtectedRoute component={Debts} />
      </Route>
      <Route path="/subscriptions">
        <ProtectedRoute component={Subscriptions} />
      </Route>
      <Route path="/insights">
        <ProtectedRoute component={Insights} />
      </Route>
      <Route path="/portfolio">
        <ProtectedRoute component={Portfolio} />
      </Route>
      <Route path="/goals">
        <ProtectedRoute component={Goals} />
      </Route>
      <Route path="/profile">
        <ProtectedRoute component={Profile} />
      </Route>

      <Route path="/dashboard">
        <Redirect to="/" />
      </Route>

      <Route path="/pricing">
        <Pricing />
      </Route>
      <Route path="/signals">
        <AdminRoute component={Signals} />
      </Route>

      <Route>
        <NotFound />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
