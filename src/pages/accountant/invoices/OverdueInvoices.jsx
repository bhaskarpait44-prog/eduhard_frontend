import usePageTitle from '@/hooks/usePageTitle'
import * as accountantApi from '@/api/accountantApi'
import { InvoiceTable } from './AllInvoices'

const OverdueInvoices = () => {
  usePageTitle('Overdue Invoices')
  return (
    <InvoiceTable
      title="Overdue Invoices"
      subtitle="Pending and partial invoices past their due date"
      fetcher={accountantApi.getOverdueInvoices}
      showOverdueDays
    />
  )
}

export default OverdueInvoices
