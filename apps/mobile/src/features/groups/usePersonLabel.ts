import { useQuery } from "@tanstack/react-query";
import { listGroupMembers } from "@/api/client";
import { useAccount } from "@/features/auth/HostedGate";

export function usePersonLabel() {
  const account = useAccount();
  const members = useQuery({queryKey:["group-members",account?.group.id??""],queryFn:({signal})=>listGroupMembers(account!.group.id,signal),enabled:!!account});
  return (id:string) => {
    if(id === "alex") return "Alex";
    if(id === "jordan") return "Jordan";
    if(id===account?.user.id)return account.user.email;
    return members.data?.find(member=>member.id===id)?.email ?? "Group member";
  };
}
