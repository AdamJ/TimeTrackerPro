import React, { useState, useEffect } from "react";
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogDescription,
	AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DiscardDayButton } from "@/components/DiscardDayButton";
import { Label } from "@/components/ui/label";
import { TimePicker } from "@/components/ui/scroll-time-picker";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { getTotalDayDuration } from "@/utils/calculationUtils";
import { AlertTriangle } from "lucide-react";

function formatDateLabel(date: Date): string {
	return date.toLocaleDateString(undefined, {
		weekday: "long",
		month: "long",
		day: "numeric"
	});
}

export const StaleDayDialog: React.FC = () => {
	const { isDayStale, dayStartTime, tasks, endDay, discardDay } = useTimeTracking();
	const [selectedTime, setSelectedTime] = useState("23:59");

	useEffect(() => {
		if (isDayStale) {
			setSelectedTime("23:59");
		}
	}, [isDayStale]);

	const handleEndDay = () => {
		if (!dayStartTime) return;
		const [hours, minutes] = selectedTime.split(":").map(Number);
		const endDateTime = new Date(dayStartTime);
		endDateTime.setHours(hours, minutes, 0, 0);
		endDay(endDateTime);
	};

	return (
		<AlertDialog open={isDayStale}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle className="flex items-center gap-2">
						<AlertTriangle aria-hidden="true" className="w-5 h-5" />
						<span>Unfinished Work Day</span>
					</AlertDialogTitle>
					<AlertDialogDescription>
						You have an open work day from{" "}
						<strong>{dayStartTime ? formatDateLabel(dayStartTime) : "a previous day"}</strong>.
						When did you finish working?
					</AlertDialogDescription>
				</AlertDialogHeader>

				<div className="py-4">
					<Label htmlFor="stale-end-time">End Time</Label>
					<TimePicker
						id="stale-end-time"
						value={selectedTime}
						onValueChange={setSelectedTime}
						aria-label="Select the time you finished working"
					/>
				</div>

				<AlertDialogFooter>
					{/* The task left running has no real end yet, so only finished time is counted. */}
					<DiscardDayButton
						taskCount={tasks.length}
						trackedMs={getTotalDayDuration(tasks, null, new Date())}
						onDiscard={discardDay}
					/>
					<Button onClick={handleEndDay}>
						End Day at {selectedTime}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
};
