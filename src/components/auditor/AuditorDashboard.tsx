import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { carbonApi } from "@/lib/api";
import { Shield, Database, FileText, Search, CheckCircle } from "lucide-react";

export default function AuditorDashboard() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [latestBlock, setLatestBlock] = useState<any>(null);
  const [blockTxs, setBlockTxs] = useState<any[]>([]);
  const [stateRoot, setStateRoot] = useState<any>(null);
  const [stateProof, setStateProof] = useState<any>(null);
  const [retirements, setRetirements] = useState<any[]>([]);

  const fetchLatestBlock = async () => {
    setLoading(true);
    try {
      const block = await carbonApi.getLatestBlock();
      setLatestBlock(block);
      
      // Also fetch transactions for this block
      if (block.block_id) {
        const txs = await carbonApi.getBlockTxs(block.block_id);
        setBlockTxs(txs.txs || []);
      }
      
      toast({
        title: "Block Data Fetched",
        description: `Latest block: ${block.block_id}`,
      });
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

  const fetchStateRoot = async () => {
    setLoading(true);
    try {
      const root = await carbonApi.getStateRoot();
      setStateRoot(root);
      
      toast({
        title: "State Root Fetched",
        description: "Successfully retrieved state root",
      });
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

  const fetchStateProof = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const accountId = formData.get('accountId') as string;
      
      const proof = await carbonApi.getStateProof(accountId);
      setStateProof(proof);
      
      toast({
        title: "State Proof Fetched",
        description: `Proof for account: ${accountId}`,
      });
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

  const fetchRetirements = async () => {
    setLoading(true);
    try {
      const retirementsData = await carbonApi.getRetirements();
      // Extract the retirements array from the response object
      const retirementsArray = retirementsData.retirements || retirementsData || [];
      setRetirements(retirementsArray);
      
      toast({
        title: "Retirements Fetched",
        description: `Found ${retirementsArray.length || 0} retirement records`,
      });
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

  const closeBlock = async () => {
    setLoading(true);
    try {
      const result = await carbonApi.closeBlock({ note: "Auditor initiated block closure" });
      
      toast({
        title: "Block Closed",
        description: `New block created: ${result.block_id}`,
      });
      
      // Refresh latest block data
      fetchLatestBlock();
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

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Latest Block */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="w-5 h-5" />
              Latest Block
            </CardTitle>
            <CardDescription>
              View latest blockchain data
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button onClick={fetchLatestBlock} disabled={loading} size="sm">
                {loading ? "Loading..." : "Fetch Latest Block"}
              </Button>
              <Button onClick={closeBlock} disabled={loading} size="sm" variant="outline">
                Close Block
              </Button>
            </div>
            
            {latestBlock && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <span className="text-muted-foreground">Block ID:</span>
                  <span className="font-mono">{latestBlock.block_id}</span>
                  
                  <span className="text-muted-foreground">Merkle Root:</span>
                  <span className="font-mono text-xs">{latestBlock.merkle_root || 'N/A'}</span>
                  
                  <span className="text-muted-foreground">TX Count:</span>
                  <span>{blockTxs.length}</span>
                </div>
                
                {blockTxs.length > 0 && (
                  <div className="mt-4">
                    <h4 className="font-medium mb-2">Transactions:</h4>
                    <div className="space-y-1">
                      {blockTxs.map((tx, index) => (
                        <div key={index} className="text-xs font-mono bg-muted p-2 rounded">
                          {tx.tx_hash}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* State Root */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5" />
              State Root
            </CardTitle>
            <CardDescription>
              View current state tree root
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={fetchStateRoot} disabled={loading} size="sm" className="w-full">
              {loading ? "Loading..." : "Fetch State Root"}
            </Button>
            
            {stateRoot && (
              <div className="space-y-2">
                <div className="text-sm">
                  <span className="text-muted-foreground">Root:</span>
                  <div className="font-mono text-xs mt-1 p-2 bg-muted rounded">
                    {stateRoot.state_root || stateRoot.root}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* State Proof */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="w-5 h-5" />
              Account Proof
            </CardTitle>
            <CardDescription>
              Verify account state proof
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={fetchStateProof} className="space-y-4">
              <div>
                <Label htmlFor="accountId">Account ID</Label>
                <Input
                  id="accountId"
                  name="accountId"
                  placeholder="account_123456"
                  required
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Verifying..." : "Get Proof"}
              </Button>
            </form>
            
            {stateProof && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Verification:</span>
                  <Badge variant={stateProof.local_verify_ok ? "default" : "destructive"}>
                    {stateProof.local_verify_ok ? "Valid" : "Invalid"}
                  </Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Retirements Report */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Retirements Report
            </CardTitle>
            <CardDescription>
              View all credit retirements
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={fetchRetirements} disabled={loading} className="w-full mb-4">
              {loading ? "Loading..." : "Fetch Retirements"}
            </Button>
            
            {retirements.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  Found {retirements.length} retirement(s)
                </p>
                <div className="max-h-64 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Credit ID</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {retirements.map((retirement, index) => (
                        <TableRow key={index}>
                          <TableCell className="font-mono text-xs">
                            {retirement.credit_id}
                          </TableCell>
                          <TableCell>{retirement.amount_g}g</TableCell>
                          <TableCell className="max-w-32 truncate">
                            {retirement.reason}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}