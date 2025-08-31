import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { generateKeyPair, keyStorage } from "@/lib/crypto";
import { carbonApi, getQuickTimes } from "@/lib/api";
import { Factory, Zap, Upload, Coins, User, Plus } from "lucide-react";

export default function ProducerDashboard() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [sensorId, setSensorId] = useState('');
  const [evidenceId, setEvidenceId] = useState('');

  const createAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const name = formData.get('name') as string;
      
      const keyPair = await generateKeyPair();
      
      const account = await carbonApi.createAccount({
        name,
        role: 'producer',
        public_key_pem: keyPair.publicKeyPem
      });
      
      keyStorage.saveKeyPair(`account_${account.id}`, keyPair);
      setAccountId(account.id);
      
      toast({
        title: "Account Created",
        description: `Producer account created with ID: ${account.id}`,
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

  const registerSensor = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!accountId) {
      toast({ title: "Error", description: "Create account first", variant: "destructive" });
      return;
    }
    
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const name = formData.get('sensorName') as string;
      const electrolyzer_id = formData.get('electrolyzerId') as string;
      
      const keyPair = await generateKeyPair();
      
      const sensor = await carbonApi.createSensor({
        name,
        electrolyzer_id,
        owner_account_id: accountId,
        public_key_pem: keyPair.publicKeyPem
      });
      
      keyStorage.saveKeyPair(`sensor_${sensor.id}`, keyPair);
      setSensorId(sensor.id);
      
      toast({
        title: "Sensor Registered",
        description: `Sensor registered with ID: ${sensor.id}`,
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

  const uploadEvidence = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const file = formData.get('evidence') as File;
      
      if (!file) {
        throw new Error('Please select a file');
      }
      
      const evidence = await carbonApi.uploadEvidence(file);
      setEvidenceId(evidence.id);
      
      toast({
        title: "Evidence Uploaded",
        description: `Evidence uploaded with ID: ${evidence.id}`,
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

  const createEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!sensorId || !evidenceId) {
      toast({ title: "Error", description: "Register sensor and upload evidence first", variant: "destructive" });
      return;
    }
    
    setLoading(true);
    
    try {
      const formData = new FormData(e.currentTarget);
      const startTime = new Date(formData.get('startTime') as string).toISOString();
      const endTime = new Date(formData.get('endTime') as string).toISOString();
      const energyKwh = parseFloat(formData.get('energyKwh') as string);
      const hydrogenKg = parseFloat(formData.get('hydrogenKg') as string);
      
      const sensorKeys = keyStorage.loadKeyPair(`sensor_${sensorId}`);
      if (!sensorKeys) {
        throw new Error('Sensor keys not found');
      }
      
      const { buildSignedEvent } = await import('@/lib/crypto');
      const signedEvent = await buildSignedEvent({
        sensor_id: sensorId,
        start_time: startTime,
        end_time: endTime,
        energy_kwh: energyKwh,
        hydrogen_kg: hydrogenKg,
        evidence_id: evidenceId
      }, sensorKeys.privateKey);
      
      const event = await carbonApi.createEvent(signedEvent);
      
      toast({
        title: "Event Created",
        description: `Event created with ID: ${event.id}`,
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

  const quickTimes = getQuickTimes();

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Create Account */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Create Producer Account
            </CardTitle>
            <CardDescription>
              Register as a hydrogen producer
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createAccount} className="space-y-4">
              <div>
                <Label htmlFor="name">Producer Name</Label>
                <Input
                  id="name"
                  name="name"
                  placeholder="GreenH2 Producer Inc."
                  required
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Creating..." : "Create Account"}
              </Button>
            </form>
            {accountId && (
              <div className="mt-4 p-3 bg-success/10 rounded-lg">
                <p className="text-sm font-medium text-success">Account ID: {accountId}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Register Sensor */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Factory className="w-5 h-5" />
              Register Sensor
            </CardTitle>
            <CardDescription>
              Register a production sensor
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={registerSensor} className="space-y-4">
              <div>
                <Label htmlFor="sensorName">Sensor Name</Label>
                <Input
                  id="sensorName"
                  name="sensorName"
                  placeholder="Electrolyzer Sensor 01"
                  required
                />
              </div>
              <div>
                <Label htmlFor="electrolyzerId">Electrolyzer ID</Label>
                <Input
                  id="electrolyzerId"
                  name="electrolyzerId"
                  placeholder="EL-2024-001"
                  required
                />
              </div>
              <Button type="submit" disabled={loading || !accountId} className="w-full">
                {loading ? "Registering..." : "Register Sensor"}
              </Button>
            </form>
            {sensorId && (
              <div className="mt-4 p-3 bg-success/10 rounded-lg">
                <p className="text-sm font-medium text-success">Sensor ID: {sensorId}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upload Evidence */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="w-5 h-5" />
              Upload Evidence
            </CardTitle>
            <CardDescription>
              Upload supporting documentation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={uploadEvidence} className="space-y-4">
              <div>
                <Label htmlFor="evidence">Evidence File</Label>
                <Input
                  id="evidence"
                  name="evidence"
                  type="file"
                  required
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Uploading..." : "Upload Evidence"}
              </Button>
            </form>
            {evidenceId && (
              <div className="mt-4 p-3 bg-success/10 rounded-lg">
                <p className="text-sm font-medium text-success">Evidence ID: {evidenceId}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Create Event */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5" />
              Create Production Event
            </CardTitle>
            <CardDescription>
              Record hydrogen production data
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createEvent} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="startTime">Start Time (UTC)</Label>
                  <Input
                    id="startTime"
                    name="startTime"
                    type="datetime-local"
                    defaultValue={quickTimes.oneHourAgo.slice(0, 16)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="endTime">End Time (UTC)</Label>
                  <Input
                    id="endTime"
                    name="endTime"
                    type="datetime-local"
                    defaultValue={quickTimes.now.slice(0, 16)}
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="energyKwh">Energy Consumed (kWh)</Label>
                <Input
                  id="energyKwh"
                  name="energyKwh"
                  type="number"
                  step="0.01"
                  placeholder="1000.0"
                  required
                />
              </div>
              <div>
                <Label htmlFor="hydrogenKg">Hydrogen Produced (kg)</Label>
                <Input
                  id="hydrogenKg"
                  name="hydrogenKg"
                  type="number"
                  step="0.01"
                  placeholder="20.0"
                  required
                />
              </div>
              <Button type="submit" disabled={loading || !sensorId || !evidenceId} className="w-full">
                {loading ? "Creating..." : "Create Event"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}