import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { generateKeyPair, keyStorage } from "@/lib/crypto";
import { carbonApi } from "@/lib/api";
import { ShoppingCart, User, Coins, Trash2, CreditCard } from "lucide-react";

export default function BuyerDashboard() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [balance, setBalance] = useState<any>(null);
  const [offers, setOffers] = useState<any[]>([]);

  const createAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const name = formData.get('name') as string;
      
      const keyPair = await generateKeyPair();
      
      const account = await carbonApi.createAccount({
        name,
        role: 'buyer',
        public_key_pem: keyPair.publicKeyPem
      });
      
      keyStorage.saveKeyPair(`account_${account.id}`, keyPair);
      setAccountId(account.id);
      
      toast({
        title: "Account Created",
        description: `Buyer account created with ID: ${account.id}`,
      });
      
      // Fetch balance after account creation
      fetchBalance(account.id);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchBalance = async (id: string = accountId) => {
    if (!id) return;
    
    try {
      const balanceData = await carbonApi.getBalance(id);
      setBalance(balanceData);
    } catch (error: any) {
      toast({
        title: "Error",
        description: `Failed to fetch balance: ${error.message}`,
        variant: "destructive",
      });
    }
  };

  const fetchOffers = async () => {
    try {
      const offersData = await carbonApi.getOffers();
      setOffers(offersData);
    } catch (error: any) {
      toast({
        title: "Error",
        description: `Failed to fetch offers: ${error.message}`,
        variant: "destructive",
      });
    }
  };

  const buyCredits = async (offerId: string, amount: number) => {
    if (!accountId) {
      toast({ title: "Error", description: "Create account first", variant: "destructive" });
      return;
    }
    
    setLoading(true);
    
    try {
      await carbonApi.buyCredit({
        buyer_id: accountId,
        offer_id: offerId,
        amount_g: amount
      });
      
      toast({
        title: "Credits Purchased",
        description: `Successfully purchased ${amount}g of carbon credits`,
      });
      
      fetchBalance();
      fetchOffers();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const retireCredits = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!accountId) {
      toast({ title: "Error", description: "Create account first", variant: "destructive" });
      return;
    }
    
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const creditId = formData.get('creditId') as string;
      const amount = parseInt(formData.get('amount') as string);
      const reason = formData.get('reason') as string;
      
      const buyerKeys = keyStorage.loadKeyPair(`account_${accountId}`);
      if (!buyerKeys) {
        throw new Error('Buyer keys not found');
      }
      
      const { buildSignedRetire } = await import('@/lib/crypto');
      const signedRetire = await buildSignedRetire({
        credit_id: creditId,
        owner_account_id: accountId,
        amount_g: amount,
        reason
      }, buyerKeys.privateKey);
      
      await carbonApi.retireCredit(signedRetire);
      
      toast({
        title: "Credits Retired",
        description: `Successfully retired ${amount}g of carbon credits`,
      });
      
      fetchBalance();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (accountId) {
      fetchBalance();
      fetchOffers();
    }
  }, [accountId]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Create Account */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Create Buyer Account
            </CardTitle>
            <CardDescription>
              Register as a carbon credit buyer
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createAccount} className="space-y-4">
              <div>
                <Label htmlFor="name">Buyer Name</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="EcoTech Corp"
                  required
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Creating..." : "Create Account"}
              </Button>
            </form>
            {accountId && (
              <div className="mt-4 p-3 bg-primary/10 rounded-lg">
                <p className="text-sm font-medium text-primary">Account ID: {accountId}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Balance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5" />
              My Balance
            </CardTitle>
            <CardDescription>
              Current carbon credit holdings
            </CardDescription>
          </CardHeader>
          <CardContent>
            {balance ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Balance (grams):</span>
                  <Badge variant="secondary">{balance.balance_g}g</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Balance (kg):</span>
                  <Badge variant="secondary">{balance.balance_kg}kg</Badge>
                </div>
                <Button onClick={() => fetchBalance()} variant="outline" size="sm" className="w-full">
                  Refresh Balance
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground">Create account to view balance</p>
            )}
          </CardContent>
        </Card>

        {/* Retire Credits */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5" />
              Retire Carbon Credits
            </CardTitle>
            <CardDescription>
              Permanently retire credits for offset claims
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={retireCredits} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="creditId">Credit ID</Label>
                  <Input
                    id="creditId"
                    name="creditId"
                    placeholder="credit_123456"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="amount">Amount (grams)</Label>
                  <Input
                    id="amount"
                    name="amount"
                    type="number"
                    placeholder="3000"
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="reason">Retirement Reason</Label>
                <Textarea
                  id="reason"
                  name="reason"
                  placeholder="Offsetting company operations for Q4 2024"
                  required
                />
              </div>
              <Button type="submit" disabled={loading || !accountId} className="w-full">
                {loading ? "Retiring..." : "Retire Credits"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Available Offers */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Available Offers
          </CardTitle>
          <CardDescription>
            Browse and purchase carbon credits
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Button onClick={fetchOffers} variant="outline" size="sm">
              Refresh Offers
            </Button>
            
            {offers.length > 0 ? (
              <div className="grid gap-4">
                {offers.map((offer) => (
                  <div key={offer.id} className="border rounded-lg p-4 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">Offer ID: {offer.id}</p>
                        <p className="text-sm text-muted-foreground">
                          Amount: {offer.amount_g}g | Price: ${offer.price_per_g}/g
                        </p>
                      </div>
                      <Badge variant="outline">
                        Total: ${(offer.amount_g * offer.price_per_g).toFixed(2)}
                      </Badge>
                    </div>
                    <Button
                      onClick={() => buyCredits(offer.id, offer.amount_g)}
                      disabled={loading || !accountId}
                      size="sm"
                    >
                      {loading ? "Purchasing..." : "Buy Credits"}
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No offers available</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}