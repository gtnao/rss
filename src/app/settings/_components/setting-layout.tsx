import { Text, Title } from "@mantine/core";
import type { ReactNode } from "react";
import classes from "./setting-layout.module.css";

// Settings that belong together, under what they are about: a box of rows
// with a line between each.
export function SettingGroup(props: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={classes.group}>
      <div className={classes.heading}>
        {/* Named for the list of the page's groups, which finds it by this. */}
        <Title order={2} size="h4" data-setting-group>
          {props.title}
        </Title>
        {props.description != null && (
          <Text size="sm" c="dimmed">
            {props.description}
          </Text>
        )}
      </div>
      <div className={classes.rows}>{props.children}</div>
    </section>
  );
}

// One setting: what it is on one side and where it is set on the other, or
// below it where that takes the row's width (stacked).
export function SettingRow(props: {
  label?: string;
  description?: ReactNode;
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={classes.row} data-stacked={props.stacked || undefined}>
      {props.label != null && (
        <div className={classes.what}>
          <Text size="sm" fw={600}>
            {props.label}
          </Text>
          {props.description != null && (
            <Text size="xs" c="dimmed">
              {props.description}
            </Text>
          )}
        </div>
      )}
      <div className={classes.control}>{props.children}</div>
    </div>
  );
}
