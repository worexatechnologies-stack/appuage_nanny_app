import React from 'react';
import { VerificationCentreContent } from '../../components/verification/VerificationCentreModal';
import { usePartner } from '../../context/PartnerContext';

export const VerificationStatusScreen: React.FC = () => {
  const { signOut } = usePartner();
  return <VerificationCentreContent onClose={signOut} />;
};
