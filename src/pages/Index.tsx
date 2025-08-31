import React, { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import ProducerDashboard from '@/components/producer/ProducerDashboard';
import BuyerDashboard from '@/components/buyer/BuyerDashboard';
import AuditorDashboard from '@/components/auditor/AuditorDashboard';
import DemoFlow from '@/components/demo/DemoFlow';

const Index = () => {
  const [activeRole, setActiveRole] = useState<'producer' | 'buyer' | 'auditor' | 'demo'>('demo');

  const renderDashboard = () => {
    switch (activeRole) {
      case 'producer':
        return <ProducerDashboard />;
      case 'buyer':
        return <BuyerDashboard />;
      case 'auditor':
        return <AuditorDashboard />;
      case 'demo':
        return <DemoFlow />;
      default:
        return <DemoFlow />;
    }
  };

  return (
    <DashboardLayout activeRole={activeRole} onRoleChange={setActiveRole}>
      {renderDashboard()}
    </DashboardLayout>
  );
};

export default Index;
