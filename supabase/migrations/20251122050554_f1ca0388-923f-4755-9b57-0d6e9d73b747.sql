-- Add DELETE policy for profiles table to allow admins to delete user profiles
CREATE POLICY "allow_delete_profiles" 
ON public.profiles 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));