# School year reset v1

The production state is unchanged while v9/schoolYear is absent or OPEN with legacy=true. Once closed, all bank permissions are gated. Next year requires year + unique epoch + recent auth_time. Deploy bank-auth-appscript/Code.gs to the existing authentication web app, not the finance web app. Bank management code is supplied separately (not committed: private bank source). Do not reset during current year. Never delete catalog/question sets. Rules and auth bridge require explicit production deployment. No automatic backup or archival feature.
