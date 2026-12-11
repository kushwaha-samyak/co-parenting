import { calendarActorLabel } from "./labels";
test("local parent labels stay familiar and hosted subject identifiers are not shown as names",()=>{
 expect(calendarActorLabel("alex")).toBe("Alex");
 expect(calendarActorLabel("jordan")).toBe("Jordan");
 expect(calendarActorLabel("google-subject-private")).toBe("Workspace member");
});
