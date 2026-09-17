import * as db from "../mongodb.mts"
import { sendMessage } from "../telegram.mts"

export const deliverNotifications = () => db.deliverNotifications(sendMessage)
