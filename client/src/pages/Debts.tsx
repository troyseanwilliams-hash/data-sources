import { useState } from "react";
import { useDebts, useCreateDebt, useDeleteDebt } from "@/hooks/use-finance";
import { useUpdateDebt } from "@/hooks/use-finance-edit";
import { AppLayout } from "@/components/layout/AppLayout";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Pencil, CreditCard, GraduationCap, Home } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const DEBT_TYPES = ["Credit Card", "Student Loan", "Mortgage", "Auto Loan", "Personal Loan"];
const EMPTY_FORM = { name: "", type: "Credit Card", amount: "", interestRate: "", minimumPayment: "" };

export default function Debts() {
  const { data: debts = [], isLoading } = useDebts();
  const createMutation = useCreateDebt();
  const updateMutation = useUpdateDebt();
  const deleteMutation = useDeleteDebt();
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const isEditing = editingId !== null;
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const typeOptions = DEBT_TYPES.includes(formData.type) ? DEBT_TYPES : [...DEBT_TYPES, formData.type];

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData(EMPTY_FORM);
  };

  const openAdd = () => {
    if (showForm && !isEditing) return closeForm();
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setShowForm(true);
  };

  const openEdit = (debt: any) => {
    setEditingId(debt.id);
    setFormData({
      name: debt.name,
      type: debt.type,
      amount: String(debt.amount ?? ""),
      interestRate: String(debt.interestRate ?? ""),
      minimumPayment: String(debt.minimumPayment ?? ""),
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formData.name.trim(),
      type: formData.type,
      amount: formData.amount,
      interestRate: formData.interestRate,
      minimumPayment: formData.minimumPayment,
    };
    if (isEditing) {
      updateMutation.mutate({ id: editingId!, ...payload }, {
        onSuccess: () => {
          toast({ title: `Updated ${payload.name}` });
          closeForm();
        },
        onError: (err: any) => toast({ title: "Couldn't save changes", description: err?.message || "Please try again", variant: "destructive" }),
      });
    } else {
      createMutation.mutate(payload, {
        onSuccess: closeForm,
        onError: (err: any) => toast({ title: "Couldn't add debt", description: err?.message || "Please try again", variant: "destructive" }),
      });
    }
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
          onClick={openAdd}
          data-testid="button-add-debt"
          className="px-5 py-2.5 rounded-xl font-semibold bg-primary text-primary-foreground shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          <Plus size={18} /> Add Liability
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            key={editingId ?? "new"}
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            onSubmit={handleSubmit}
            className="glass-panel p-6 rounded-2xl overflow-hidden border-rose-500/20 shadow-rose-500/5"
          >
            <h3 className="font-display font-bold text-lg mb-4">{isEditing ? "Edit Debt" : "New Debt Details"}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2">
                <label className="block text-sm font-medium mb-1.5">Debt Name</label>
                <input required value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} placeholder="Chase Sapphire" className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all" />
              </div>
              <div className="lg:col-span-1">
                <label className="block text-sm font-medium mb-1.5">Type</label>
                <select value={formData.type} onChange={(e) => setFormData(p => ({ ...p, type: e.target.value }))} className="w-full px-4 py-2.5 rounded-xl bg-background border border-border focus:border-primary outline-none transition-all">
                  {typeOptions.map((t) => <option key={t}>{t}</option>)}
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
              <button type="button" onClick={closeForm} className="px-5 py-2.5 rounded-xl font-medium text-muted-foreground hover:bg-muted transition-colors">Cancel</button>
              <button type="submit" disabled={isSaving} data-testid="button-save-debt" className="px-6 py-2.5 rounded-xl font-semibold bg-rose-600 text-white shadow-md hover:bg-rose-700 disabled:opacity-50 transition-colors">
                {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Save Liability"}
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
            <div key={debt.id} className={`glass-panel p-6 rounded-2xl group card-hover relative overflow-hidden ${editingId === debt.id ? "ring-2 ring-rose-500/40" : ""}`}>
              <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/5 rounded-bl-full -z-10" />
              <div className="flex justify-between items-start mb-4">
                <div className="w-12 h-12 rounded-xl bg-background shadow-sm border border-border/50 flex items-center justify-center">
                  {getIcon(debt.type)}
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(debt)}
                    data-testid={`button-edit-debt-${debt.id}`}
                    className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-all"
                    title="Edit debt"
                    aria-label={`Edit ${debt.name}`}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    onClick={() => deleteMutation.mutate(debt.id, {
                      onSuccess: () => {
                        toast({ title: `Removed ${debt.name}` });
                        if (editingId === debt.id) closeForm();
                      },
                      onError: (err: any) => toast({ title: "Couldn't delete debt", description: err?.message || "Please try again", variant: "destructive" }),
                    })}
                    disabled={deleteMutation.isPending}
                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 transition-all"
                    title="Delete debt"
                    aria-label={`Delete ${debt.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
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
