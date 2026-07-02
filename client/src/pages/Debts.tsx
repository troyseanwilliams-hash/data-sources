import { useState } from "react";
import { useDebts, useCreateDebt, useDeleteDebt } from "@/hooks/use-finance";
import { AppLayout } from "@/components/layout/AppLayout";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, CreditCard, GraduationCap, Home } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Debts() {
  const { data: debts = [], isLoading } = useDebts();
  const createMutation = useCreateDebt();
  const deleteMutation = useDeleteDebt();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ 
    name: "", type: "Credit Card", amount: "", interestRate: "", minimumPayment: "" 
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      name: formData.name,
      type: formData.type,
      amount: formData.amount,
      interestRate: formData.interestRate,
      minimumPayment: formData.minimumPayment
    }, {
      onSuccess: () => {
        setShowForm(false);
        setFormData({ name: "", type: "Credit Card", amount: "", interestRate: "", minimumPayment: "" });
      }
    });
  };

  const getIcon = (type: string) => {
    if (type.includes("Mortgage")) return <Home className="text-indigo-500" />;
    if (type.includes("Student")) return <GraduationCap className="text-blue-500" />;
    return <CreditCard className="text-rose-500" />;
  };

  return (
    <AppLayout>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Debts</h1>
          <p className="text-muted-foreground mt-1">Track liabilities and plan your payoff strategy.</p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-5 py-2.5 rounded-xl font-semibold bg-primary text-primary-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus size={18} /> Add Liability
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            onSubmit={handleSubmit}
            className="glass-panel p-6 rounded-2xl overflow-hidden border-rose-500/20 shadow-rose-500/5"
          >
            <h3 className="font-display font-bold text-lg mb-4">New Debt Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2">
                <label className="block text-sm font-medium mb-1.5">Debt Name</label>
                <input required value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="Chase Sapphire" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
              <div className="lg:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Type</label>
                <select value={formData.type} onChange={(e) => setFormData(p => ({ ...p, type: e.target.value }))} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all">
                  <option>Credit Card</option>
                  <option>Student Loan</option>
                  <option>Mortgage</option>
                  <option>Auto Loan</option>
                  <option>Personal Loan</option>
                </select>
              </div>
              <div className="lg:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Total Amount ($)</label>
                <input required type="number" step="0.01" value={formData.amount} onChange={(e) => setFormData(p => ({ ...p, amount: e.target.value }))} placeholder="2500.00" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
              <div className="lg:col-span-1">
                <label className="block text-sm font-medium mb-1.5">APR (%)</label>
                <input required type="number" step="0.01" value={formData.interestRate} onChange={(e) => setFormData(p => ({ ...p, interestRate: e.target.value }))} placeholder="19.99" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-sm font-medium mb-1.5">Minimum Payment ($)</label>
                <input required type="number" step="0.01" value={formData.minimumPayment} onChange={(e) => setFormData(p => ({ ...p, minimumPayment: e.target.value }))} placeholder="75.00" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setShowForm(false)} className="px-5 py-2.5 rounded-xl font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="px-6 py-2.5 rounded-xl font-semibold bg-rose-600 text-white shadow-md hover:bg-rose-700 disabled:opacity-50 transition-colors">
                {createMutation.isPending ? "Saving..." : "Save Liability"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {isLoading ? (
        <div className="h-40 flex items-center justify-center"><div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" /></div>
      ) : debts.length === 0 ? (
        <div className="glass-panel p-12 rounded-3xl text-center flex flex-col items-center">
          <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mb-4">
            <CreditCard size={32} className="text-rose-500" />
          </div>
          <h3 className="text-xl font-bold font-display">Debt-free? Great!</h3>
          <p className="text-muted-foreground mt-2 max-w-md">If you have any liabilities like credit cards or mortgages, add them here to see the big picture.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {debts.map((debt) => (
            <div key={debt.id} className="glass-panel p-6 rounded-2xl group card-hover relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-bl-full -z-10" />
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-xl bg-background shadow-sm border border-border/50 flex items-center justify-center">
                  {getIcon(debt.type)}
                </div>
                <button
                  onClick={() => deleteMutation.mutate(debt.id, {
                    onSuccess: () => toast({ title: `Removed ${debt.name}` }),
                    onError: (err: any) => toast({ title: "Couldn't delete debt", description: err?.message || "Please try again", variant: "destructive" }),
                  })}
                  disabled={deleteMutation.isPending}
                  className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              <p className="text-sm font-medium text-muted-foreground">{debt.type}</p>
              <h3 className="text-lg font-bold text-foreground truncate">{debt.name}</h3>
              <p className="text-2xl font-display font-bold mt-3 text-rose-600">${Number(debt.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              
              <div className="mt-4 pt-4 border-t border-border/50 flex justify-between text-sm">
                <div>
                  <p className="text-muted-foreground text-xs">Interest (APR)</p>
                  <p className="font-semibold">{debt.interestRate}%</p>
                </div>
                <div className="text-right">
                  <p className="text-muted-foreground text-xs">Min Payment</p>
                  <p className="font-semibold">${Number(debt.minimumPayment).toLocaleString()}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppLayout>
  );
}
