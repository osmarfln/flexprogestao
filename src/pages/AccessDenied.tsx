import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldX } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Footer } from "@/components/Footer";

const AccessDenied = () => {
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <div className="p-4 bg-destructive/10 rounded-full">
                <ShieldX className="w-12 h-12 text-destructive" />
              </div>
            </div>
            <CardTitle className="text-2xl">Acesso Bloqueado</CardTitle>
            <CardDescription className="text-base mt-2">
              Sua conta ainda não foi autorizada pelo administrador.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-muted p-4 rounded-lg text-sm text-muted-foreground text-center">
              Por favor, aguarde a aprovação do administrador para acessar o sistema.
              Você receberá um email quando sua conta for ativada.
            </div>
            <Button 
              onClick={handleSignOut}
              variant="outline"
              className="w-full"
            >
              Fazer Logout
            </Button>
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
};

export default AccessDenied;
