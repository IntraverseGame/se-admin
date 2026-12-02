import { Card, CardBody } from "@/shared/ui/card.tsx";

/** The placeholder home page: the first feature replaces it. */
export const HomePage = () => (
  <div className="flex flex-col gap-4">
    <h1 className="text-xl font-medium">SuperEngine Admin</h1>
    <Card>
      <CardBody className="text-muted-foreground">
        No pages yet. Domain modules live under <code>src/modules</code>; a page
        composes them in <code>src/app/pages</code>.
      </CardBody>
    </Card>
  </div>
);
