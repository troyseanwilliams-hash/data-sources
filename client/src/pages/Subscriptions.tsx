import { useState } from "react";
import { useSubscriptions, useCreateSubscription, useDeleteSubscription } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Rotate3d, Play, Monitor, Music } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Subscriptions() {
  const { data: subs = [], isLoading } = useSubscriptions();
  const createMutation = useCreateSubscription();
  const deleteMutation = useDeleteSubscription();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ 
    name: "", amount: "", billingCycle: "monthly", nextBillingDate: new Date().toISOString().split('T')[0] 
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name: formData.name,
      amount: formData.amount,
      billingCycle: formData.billingCycle,
      nextBillingDate: new Date(formData.nextBillingDate)
    }, {
      onSuccess: () => {
        setShowForm(false);
        setFormData({ name: "", amount: "", billingCycle: "monthly", nextBillingDate: new Date().toISOString().split('T')[0] });
      }
    });
  };

  const getIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes("netflix") || n.includes("hulu") || n.includes("tv")) return <Monitor className="text-red-500" />;
    if (n.includes("spotify") || n.includes("music") || n.includes("apple")) return <Music className="text-emerald-500" />;
    if (n.includes("gym") || n.includes("fitness")) return <Play className="text-orange-500" />;
    return <Rotate3d className="text-primary" />;
  };

  const totalMonthly = subs.reduce((sum, s) => {
    const amt = Number(s.amount);
    return sum + (s.billingCycle === 'yearly' ? amt / 12 : amt);
  }, 0);

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Recurring</h1>
          <p className="text-muted-foreground mt-1">
            Tracking {subs.length} active subscriptions (~${totalMonthly.toFixed(2)}/mo)
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-5 py-2.5 rounded-xl font-semibold bg-primary text-primary-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus size={18} /> Add Subscription
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            onSubmit={handleSubmit}
            className="glass-panel p-6 rounded-2xl overflow-hidden border-orange-500/20 shadow-orange-500/5"
          >
            <h3 className="font-display font-bold text-lg mb-4">New Subscription</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Service Name</label>
                <input required value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="Netflix" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Cost ($)</label>
                <input required type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData(p => ({ ...p, amount: e.target.value }))} placeholder="15.99" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Cycle</label>
                <select value={formData.billingCycle} onChange={(e) => setFormData(p => ({ ...p, billingCycle: e.target.value }))} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all">
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Next Bill Date</label>
                <input required type="date" value={formData.nextBillingDate} onChange={(e) => setFormData(p => ({ ...p, nextBillingDate: e.target.value }))} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="px-6 py-2.5 rounded-xl font-semibold bg-orange-500 text-white shadow-md hover:bg-orange-600 disabled:opacity-50 transition-colors">
                {createMutation.isPending ? "Adding..." : "Add Service"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {isLoading ? (
        <div className="h-40 flex items-center justify-center"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>
      ) : subs.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center">
          <div className="w-16 h-16 bg-orange-500/10 rounded-full flex items-center justify-center mb-4">
            <Rotate3d size={32} className="text-orange-500" />
          </div>
          <h3 className="text-xl font-bold font-display">No subscriptions tracked</h3>
          <p className="text-muted-foreground mt-2 max-w-md">Find hidden costs by adding your monthly recurring payments here.</p>
        </div>
      ) : (
        <div className="bg-card border border-border/50 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border/50 bg-muted/30">
                  <th className="p-4 font-medium text-muted-foreground">Service</th>
                  <th className="p-4 font-medium text-muted-foreground">Cost</th>
                  <th className="p-4 font-medium text-muted-foreground">Cycle</th>
                  <th className="p-4 font-medium text-muted-foreground">Next Bill</th>
                  <th className="p-4 font-medium text-muted-foreground text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {subs.map((sub) => (
                  <tr key={sub.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-background border border-border/50 flex items-center justify-center shadow-sm">
                          {getIcon(sub.name)}
                        </div>
                        <span className="font-semibold text-foreground">{sub.name}</span>
                      </div>
                    </td>
                    <td className="p-4 font-display font-bold text-lg">${Number(sub.amount).toFixed(2)}</td>
                    <td className="p-4 text-muted-foreground capitalize">
                      <span className={`inline-block px-2 py-1 rounded-md text-xs font-medium ${sub.billingCycle === 'yearly' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                        {sub.billingCycle}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(sub.nextBillingDate).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => deleteMutation.mutate(sub.id, {
                          onSuccess: () => toast({ title: `Removed ${sub.name}` }),
                          onError: (err: any) => toast({ title: "Couldn't delete subscription", description: err?.message || "Please try again", variant: "destructive" }),
                        })}
                        disabled={deleteMutation.isPending}
                        className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
