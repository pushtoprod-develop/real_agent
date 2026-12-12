import { AuthForm } from "../auth-form";
export default async function Page({ searchParams }: PageProps<"/register">) {
  const { error } = await searchParams;
  return (
    <AuthForm
      mode="register"
      error={typeof error === "string" ? error : undefined}
    />
  );
}
