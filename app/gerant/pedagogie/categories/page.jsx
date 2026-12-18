import { redirect } from "next/navigation";

export const metadata = { title: "Banque de questions" };

export default function AnciennePageCategories() {
  redirect("/gerant/pedagogie/questions");
}
