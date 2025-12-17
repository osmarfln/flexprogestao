-- Add trial_ends_at column to profiles
ALTER TABLE public.profiles 
ADD COLUMN trial_ends_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '3 days');

-- Update existing profiles to have a trial period (optional - for existing users)
UPDATE public.profiles 
SET trial_ends_at = created_at + interval '3 days'
WHERE trial_ends_at IS NULL;

-- Update the handle_new_user function to set trial_ends_at
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert profile with 3-day trial
  INSERT INTO public.profiles (id, user_id, email, full_name, authorized, trial_ends_at)
  VALUES (
    NEW.id,
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    false,
    now() + interval '3 days'
  );
  
  -- Insert default user role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  
  RETURN NEW;
END;
$$;