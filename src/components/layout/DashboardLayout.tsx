import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Leaf, Factory, ShoppingCart, Shield } from "lucide-react";

interface DashboardLayoutProps {
  children: React.ReactNode;
  activeRole: 'producer' | 'buyer' | 'auditor' | 'demo';
  onRoleChange: (role: 'producer' | 'buyer' | 'auditor' | 'demo') => void;
}

const roleConfig = {
  producer: {
    icon: Factory,
    label: 'Producer',
    description: 'Create events, mint credits, register sensors',
    color: 'success'
  },
  buyer: {
    icon: ShoppingCart,
    label: 'Buyer',
    description: 'Purchase and retire carbon credits',
    color: 'primary'
  },
  auditor: {
    icon: Shield,
    label: 'Auditor',
    description: 'View blocks, proofs, and reports',
    color: 'warning'
  },
  demo: {
    icon: Leaf,
    label: 'Demo',
    description: 'Run end-to-end demo flow',
    color: 'accent'
  }
};

export default function DashboardLayout({ children, activeRole, onRoleChange }: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <Leaf className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Carbon Credit Tracker</h1>
              <p className="text-muted-foreground">Decentralized carbon credit verification system</p>
            </div>
          </div>

          <Tabs value={activeRole} onValueChange={(value) => onRoleChange(value as any)}>
            <TabsList className="grid w-full grid-cols-4">
              {Object.entries(roleConfig).map(([role, config]) => {
                const Icon = config.icon;
                return (
                  <TabsTrigger key={role} value={role} className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    {config.label}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            {React.createElement(roleConfig[activeRole].icon, { className: "w-5 h-5" })}
            <h2 className="text-xl font-semibold">{roleConfig[activeRole].label} Dashboard</h2>
            <Badge variant="secondary">{roleConfig[activeRole].color}</Badge>
          </div>
          <p className="text-muted-foreground">{roleConfig[activeRole].description}</p>
        </div>

        {children}
      </main>
    </div>
  );
}